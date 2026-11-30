import type { Db } from '../../data/db/client';
import type { SqlRunner } from '../../data/db/sqlRunner';
import {
  FORGE_EQUIPMENT,
  FORGE_EQUIPMENT_BY_ID,
  FORGE_EQUIPMENT_MAX_UPGRADE,
  forgeCraftKey,
  forgeUpgradeKey,
  forgeSellKey,
  effectiveForgeStats,
  type ForgeFilterSlot,
} from '../../data/content/forgeEquipmentCatalog';
import { createId } from '../../utils/id';
import * as forgeEquipmentRepo from '../../data/db/repositories/forgeEquipmentRepo';
import * as kingdomRepo from '../../data/db/repositories/kingdomRepo';
import * as campaignRepo from '../../data/db/repositories/campaignRepo';
import * as rpgRepo from '../../data/db/repositories/rpgRepo';
import { isForgeEquipmentId, type ForgeEquipSlot } from '../../data/content/forgeEquipmentCatalog';
import { forgeResaleGoldForRow } from './forgeLedger';

type Conn = Db | SqlRunner;

export interface ForgeRecipeView {
  catalogId: string;
  name: string;
  slot: ForgeEquipSlot;
  rarity: string;
  craftGold: number;
  craftShards: number;
  minForgeBuilding: number;
  minBastionBuilding: number;
  owned: boolean;
  upgradeLevel: number;
  canCraft: boolean;
  canUpgrade: boolean;
  nextUpgradeCost: number | null;
  statsPreview: string;
  prerequisiteText: string;
  acquisitionCycleId?: string;
}

export async function getForgeEquipmentDashboard(db: Conn, filter: ForgeFilterSlot = 'all') {
  await kingdomRepo.ensureKingdomDefaults(db);
  const levels = await kingdomRepo.listBuildingLevels(db);
  const forgeLv = levels.forge ?? 0;
  const bastionLv = levels.bastion ?? 0;
  const gold = await rpgRepo.getGoldBalance(db);
  const character = await rpgRepo.getCharacter(db);
  const owned = await forgeEquipmentRepo.listForgedEquipment(db);
  const ownedMap = new Map(owned.map((o) => [o.catalogId, o]));

  const recipes: ForgeRecipeView[] = [];
  for (const def of FORGE_EQUIPMENT) {
    if (filter !== 'all' && def.slot !== filter) continue;
    const row = ownedMap.get(def.id);
    const upgradeLevel = row?.upgradeLevel ?? 0;
    const nextLv = upgradeLevel < FORGE_EQUIPMENT_MAX_UPGRADE ? upgradeLevel + 1 : null;
    const nextCost = nextLv ? def.upgradeGold[nextLv - 1]! : null;
    const eff = effectiveForgeStats(def, upgradeLevel);
    const statsParts: string[] = [];
    if (eff.attack) statsParts.push(`+${eff.attack} attaque`);
    if (eff.hp) statsParts.push(`+${eff.hp} PV`);
    if (eff.defense) statsParts.push(`+${eff.defense} défense`);
    if (eff.concentration) statsParts.push(`+${eff.concentration} concentration`);
    const prereq: string[] = [];
    if (def.minForgeBuilding > 0) prereq.push(`Forge niv. ${def.minForgeBuilding}`);
    if (def.minBastionBuilding > 0) prereq.push(`Bastion niv. ${def.minBastionBuilding}`);
    if (def.minCampaignStage) prereq.push(`Campagne palier ${def.minCampaignStage}`);
    const campaign = await campaignRepo.getCampaignProgress(db);
    const meetsCampaign = (def.minCampaignStage ?? 0) <= campaign.highestUnlocked;
    const meetsPrereq =
      forgeLv >= def.minForgeBuilding &&
      bastionLv >= def.minBastionBuilding &&
      meetsCampaign;
    recipes.push({
      catalogId: def.id,
      name: def.name,
      slot: def.slot,
      rarity: def.rarity,
      craftGold: def.craftGold,
      craftShards: def.craftShards,
      minForgeBuilding: def.minForgeBuilding,
      minBastionBuilding: def.minBastionBuilding,
      owned: !!row,
      upgradeLevel,
      canCraft:
        !row &&
        meetsPrereq &&
        gold >= def.craftGold &&
        character.shards >= def.craftShards,
      canUpgrade: !!row && nextCost != null && meetsPrereq && gold >= nextCost,
      nextUpgradeCost: nextCost,
      statsPreview: statsParts.length ? statsParts.join(' · ') : '—',
      prerequisiteText: prereq.length ? prereq.join(' · ') : 'Aucun',
      acquisitionCycleId: row?.acquisitionCycleId,
    });
  }
  return { gold, shards: character.shards, forgeLv, bastionLv, recipes };
}

export type ForgeActionResult = { ok: boolean; code?: string; message: string };

export async function confirmForgeCraft(db: Db, catalogId: string): Promise<ForgeActionResult> {
  const def = FORGE_EQUIPMENT_BY_ID[catalogId];
  if (!def) return { ok: false, code: 'unknown', message: 'Objet inconnu.' };
  let result: ForgeActionResult = { ok: false, message: 'Forge indisponible.' };
  try {
  await db.withExclusiveTransactionAsync(async (tx) => {
    const existing = await forgeEquipmentRepo.getForgedEquipment(tx, catalogId);
    if (existing) {
      result = { ok: false, code: 'owned', message: 'Tu possèdes déjà cette pièce (permanente).' };
      return;
    }
    const levels = await kingdomRepo.listBuildingLevels(tx);
    const progress = await campaignRepo.getCampaignProgress(tx);
    if ((def.minCampaignStage ?? 0) > progress.highestUnlocked) {
      result = { ok: false, code: 'campaign', message: `Palier de campagne ${def.minCampaignStage} requis.` };
      return;
    }
    if ((levels.forge ?? 0) < def.minForgeBuilding || (levels.bastion ?? 0) < def.minBastionBuilding) {
      result = { ok: false, code: 'prereq', message: 'Prérequis de bâtiment non atteints.' };
      return;
    }
    const character = await rpgRepo.getCharacter(tx);
    if (character.shards < def.craftShards) {
      result = { ok: false, code: 'shards', message: 'Éclats insuffisants.' };
      return;
    }
    const cycleId = createId('acq');
    const key = forgeCraftKey(cycleId);
    const spent = await rpgRepo.spendGold(tx, def.craftGold, `Forge — ${def.name}`, key);
    if (spent === 'insufficient') {
      result = { ok: false, code: 'gold', message: `Il manque de l'or (${def.craftGold} requis).` };
      return;
    }
    if (spent === 'duplicate') {
      const again = await forgeEquipmentRepo.getForgedEquipment(tx, catalogId);
      result = again
        ? { ok: true, message: `${def.name} déjà forgée.` }
        : { ok: false, code: 'inconsistent', message: 'Dépense enregistrée mais objet absent.' };
      return;
    }
    if (def.craftShards > 0) {
      const shardOk = await rpgRepo.spendShards(
        tx,
        def.craftShards,
        `Forge — ${def.name}`,
        `${key}:shards`,
      );
      if (!shardOk) {
        throw new Error('forge_craft_shard_rollback');
      }
    }
    const now = new Date().toISOString();
    const ins = await forgeEquipmentRepo.insertForgedEquipment(tx, catalogId, now, cycleId);
    if (!ins) {
      result = { ok: true, message: `${def.name} déjà présente.` };
      return;
    }
    result = { ok: true, message: `${def.name} forgée ! Équipe-la depuis l'onglet Héros.` };
  });
  } catch (err) {
    if (String((err as Error)?.message).includes('forge_craft_shard_rollback')) {
      return { ok: false, code: 'shards', message: 'Éclats insuffisants — aucun or débité.' };
    }
    throw err;
  }
  return result;
}

export async function confirmForgeUpgrade(
  db: Db,
  catalogId: string,
  expectedCurrentLevel: number,
  expectedAcquisitionCycleId?: string,
): Promise<ForgeActionResult> {
  const def = FORGE_EQUIPMENT_BY_ID[catalogId];
  if (!def) return { ok: false, code: 'unknown', message: 'Objet inconnu.' };
  if (
    !Number.isInteger(expectedCurrentLevel) ||
    expectedCurrentLevel < 0 ||
    expectedCurrentLevel > FORGE_EQUIPMENT_MAX_UPGRADE
  ) {
    return { ok: false, code: 'level_mismatch', message: 'Niveau affiché invalide — rafraîchis et réessaie.' };
  }
  let result: ForgeActionResult = { ok: false, message: 'Amélioration impossible.' };
  await db.withExclusiveTransactionAsync(async (tx) => {
    const row = await forgeEquipmentRepo.getForgedEquipment(tx, catalogId);
    if (!row) {
      result = { ok: false, code: 'missing', message: 'Forger d’abord cet objet.' };
      return;
    }
    if (row.upgradeLevel !== expectedCurrentLevel) {
      result = {
        ok: false,
        code: 'level_mismatch',
        message: `${def.name} : +${row.upgradeLevel} (attendu +${expectedCurrentLevel}). Rafraîchis et réessaie.`,
      };
      return;
    }
    if (
      expectedAcquisitionCycleId != null &&
      row.acquisitionCycleId !== expectedAcquisitionCycleId
    ) {
      result = {
        ok: false,
        code: 'cycle_mismatch',
        message: `${def.name} : cycle d'acquisition changé — rafraîchis et réessaie.`,
      };
      return;
    }
    if (row.upgradeLevel >= FORGE_EQUIPMENT_MAX_UPGRADE) {
      result = { ok: false, code: 'max', message: 'Amélioration maximale (+3).' };
      return;
    }
    const next = row.upgradeLevel + 1;
    const cost = def.upgradeGold[next - 1]!;
    const key = forgeUpgradeKey(row.acquisitionCycleId, next);
    const spent = await rpgRepo.spendGold(tx, cost, `Forge +${next} — ${def.name}`, key);
    if (spent === 'insufficient') {
      result = { ok: false, code: 'gold', message: `Or insuffisant (${cost}).` };
      return;
    }
    if (spent === 'duplicate') {
      const cur = await forgeEquipmentRepo.getForgedEquipment(tx, catalogId);
      if (cur && cur.upgradeLevel >= next) {
        result = { ok: true, message: `${def.name} déjà à +${cur.upgradeLevel}.` };
        return;
      }
      result = { ok: false, code: 'inconsistent', message: 'Dépense en double incohérente.' };
      return;
    }
    await forgeEquipmentRepo.setForgedUpgradeLevel(tx, catalogId, next);
    const eff = effectiveForgeStats(def, next);
    const parts: string[] = [`+${next}`];
    if (eff.attack) parts.push(`${eff.attack} attaque`);
    result = { ok: true, message: `${def.name} amélioré (${parts.join(' · ')})` };
  });
  return result;
}

export async function equipForgeItem(db: Db, catalogId: string): Promise<ForgeActionResult> {
  const def = FORGE_EQUIPMENT_BY_ID[catalogId];
  if (!def) return { ok: false, message: 'Objet inconnu.' };
  const row = await forgeEquipmentRepo.getForgedEquipment(db, catalogId);
  if (!row) return { ok: false, message: 'Tu ne possèdes pas cet objet.' };
  await rpgRepo.equipItem(db, def.slot, catalogId);
  return { ok: true, message: `${def.name} équipé.` };
}

export async function unequipForgeSlot(db: Db, slot: ForgeEquipSlot): Promise<ForgeActionResult> {
  await rpgRepo.equipItem(db, slot, null);
  return { ok: true, message: 'Emplacement vidé.' };
}

export async function toggleForgedFavorite(db: Db, catalogId: string): Promise<ForgeActionResult> {
  const row = await forgeEquipmentRepo.getForgedEquipment(db, catalogId);
  if (!row) return { ok: false, message: 'Objet introuvable.' };
  const next = !row.isFavorite;
  await forgeEquipmentRepo.setForgedFavorite(db, catalogId, next);
  return { ok: true, message: next ? 'Ajouté aux favoris.' : 'Retiré des favoris.' };
}

export async function toggleForgedProtected(db: Db, catalogId: string): Promise<ForgeActionResult> {
  const row = await forgeEquipmentRepo.getForgedEquipment(db, catalogId);
  if (!row) return { ok: false, message: 'Objet introuvable.' };
  const next = !row.isProtected;
  await forgeEquipmentRepo.setForgedProtected(db, catalogId, next);
  return { ok: true, message: next ? 'Objet protégé — revente bloquée.' : 'Protection retirée.' };
}

export type ForgeSellConfirmation = {
  expectedUpgradeLevel: number;
  expectedAcquisitionCycleId: string;
  expectedResaleGold: number;
};

export async function confirmSellForgedEquipment(
  db: Db,
  catalogId: string,
  expected?: ForgeSellConfirmation,
): Promise<ForgeActionResult> {
  const def = FORGE_EQUIPMENT_BY_ID[catalogId];
  if (!def) return { ok: false, code: 'unknown', message: 'Objet inconnu.' };
  let result: ForgeActionResult = { ok: false, message: 'Revente impossible.' };
  try {
    await db.withExclusiveTransactionAsync(async (tx) => {
      const row = await forgeEquipmentRepo.getForgedEquipment(tx, catalogId);
      if (!row) {
        result = { ok: false, code: 'missing', message: 'Tu ne possèdes pas cet objet.' };
        return;
      }
      if (row.isProtected) {
        result = { ok: false, code: 'protected', message: 'Pièce protégée — désactive la protection d’abord.' };
        return;
      }
      if (expected) {
        if (row.upgradeLevel !== expected.expectedUpgradeLevel) {
          result = {
            ok: false,
            code: 'level_mismatch',
            message: `${def.name} : niveau +${row.upgradeLevel} (attendu +${expected.expectedUpgradeLevel}). Rafraîchis et réessaie.`,
          };
          return;
        }
        if (row.acquisitionCycleId !== expected.expectedAcquisitionCycleId) {
          result = {
            ok: false,
            code: 'cycle_mismatch',
            message: `${def.name} : cycle d'acquisition changé — confirmation obsolète.`,
          };
          return;
        }
      }
      const resale = await forgeResaleGoldForRow(tx, row, def);
      if (resale === null) {
        result = {
          ok: false,
          code: 'ledger_incomplete',
          message: 'Revente refusée — historique d’achat introuvable pour ce cycle.',
        };
        return;
      }
      if (resale <= 0) {
        result = { ok: false, code: 'no_resale', message: 'Cette pièce n’est pas revendable.' };
        return;
      }
      if (expected && resale !== expected.expectedResaleGold) {
        result = {
          ok: false,
          code: 'price_mismatch',
          message: `Revente refusée — prix actuel ${resale} or (attendu ${expected.expectedResaleGold}). Rafraîchis.`,
        };
        return;
      }
      const slots = await rpgRepo.listEquipment(tx);
      const equipped = slots.find((s) => s.itemId === catalogId);
      if (equipped) {
        result = {
          ok: false,
          code: 'equipped',
          message: 'Retire cette pièce avant de la vendre.',
        };
        return;
      }
      const sellKey = forgeSellKey(row.acquisitionCycleId);
      const credited = await rpgRepo.addGold(tx, resale, `Revente — ${def.name}`, sellKey, new Date().toISOString());
      if (credited === 'duplicate') {
        const still = await forgeEquipmentRepo.getForgedEquipment(tx, catalogId);
        result = still
          ? { ok: false, code: 'ledger_inconsistent', message: 'Revente déjà enregistrée — contacte l’export si le doublon persiste.' }
          : { ok: true, message: `${def.name} déjà revendu (+${resale} or).` };
        return;
      }
      const deleted = await forgeEquipmentRepo.deleteForgedEquipment(tx, catalogId);
      if (!deleted) {
        throw new Error('forge_sell_delete_failed');
      }
      result = { ok: true, message: `${def.name} vendu · +${resale} or (50 % de l'investissement).` };
    });
  } catch (err) {
    if (String((err as Error)?.message).includes('forge_sell_delete_failed')) {
      return { ok: false, code: 'delete_failed', message: 'Revente annulée — ligne équipement introuvable.' };
    }
    throw err;
  }
  return result;
}

export async function listEquippedForgePieces(db: Conn) {
  const slots = await rpgRepo.listEquipment(db);
  const pieces: Array<{ slot: ForgeEquipSlot; catalogId: string; upgradeLevel: number }> = [];
  for (const s of slots) {
    if (!s.itemId || !isForgeEquipmentId(s.itemId)) continue;
    const row = await forgeEquipmentRepo.getForgedEquipment(db, s.itemId);
    if (!row) continue;
    pieces.push({ slot: s.slot as ForgeEquipSlot, catalogId: s.itemId, upgradeLevel: row.upgradeLevel });
  }
  return pieces;
}