import type { Db } from '../../data/db/client';
import type { SqlRunner } from '../../data/db/sqlRunner';
import {
  ARENA_ENEMY_DEFS,
  FIRST_WIN_ITEM_ID,
  FORGE_BUILDING_ID,
  FORGE_DAMAGE_PER_LEVEL,
  FORGE_LEVEL_LABELS,
  FORGE_MAX_LEVEL,
  FORGE_UPGRADE_COST,
  HERO_BASE_DAMAGE,
  MIST_WOLF_ID,
  THORN_GUARDIAN_ID,
  type ArenaEnemyId,
  type EnemyId,
} from '../../data/content/kingdom';
import {
  CAMPAIGN_TROPHY_ITEM_ID,
  REGIONAL_BOSS_TROPHY_BY_STAGE,
  ELORIA_CAMPAIGN_ZONE,
  regionForStageNumber,
  stageById,
  ELORIA_REGIONS,
} from '../../data/content/eloriaCampaign';
import * as campaignRepo from '../../data/db/repositories/campaignRepo';
import * as kingdomRepo from '../../data/db/repositories/kingdomRepo';
import * as combatVictoryRepo from '../../data/db/repositories/combatVictoryRepo';
import * as profileRepo from '../../data/db/repositories/profileRepo';
import * as rpgRepo from '../../data/db/repositories/rpgRepo';
import { COMBAT_POTIONS, type CombatPotionId } from '../../data/content/combatPotions';
import { potionStock } from './potionService';
import {
  applyPlayerAction,
  combatStatsFromBonuses,
  createInitialCombat,
  enemyDisplayName,
  skillAffordable,
  ultimateReady,
  type CombatAction,
  type CombatDerivedStats,
  type CombatOutcome,
  previewForgeDamageBonus,
} from '../combat/combatEngine';
import { seedCombatFxPlayedKeys } from '../combat/combatFxPlayback';
import { mergeFxPlayedKeys } from '../combat/combatLogCodec';
import type { CombatFxPulse } from '../combat/combatEngine';
import { getHeroSkillBoard } from './heroSkillService';
import { grantMissingBossTrophies } from './campaignTrophyRetroService';
import { COMBAT_POTION_LIMIT } from '../../data/content/heroSkillTree';
import { consumePotionFromInventory } from './potionService';
import { resolveHeroCombatStats, sumEquipmentStats } from '../combat/heroCombatStats';
import { listEquippedForgePieces } from './forgeEquipmentService';
import {
  KINGDOM_BUILDINGS,
  KINGDOM_BUILDING_IDS,
  buildingUpgradeKey,
  combatBonusesFromLevels,
  type KingdomBuildingId,
} from '../../data/content/kingdomBuildings';
import type { ClassId } from '../models/types';

type Conn = Db | SqlRunner;

export function forgeUpgradeKey(level: number): string {
  return buildingUpgradeKey('forge', level);
}

export async function getKingdomCombatBonuses(db: Conn) {
  await kingdomRepo.ensureKingdomDefaults(db);
  const levels = await kingdomRepo.listBuildingLevels(db);
  const filled = Object.fromEntries(
    KINGDOM_BUILDING_IDS.map((id) => [id, levels[id] ?? 0]),
  ) as Record<KingdomBuildingId, number>;
  return combatBonusesFromLevels(filled);
}

export async function getKingdomView(db: Conn) {
  await kingdomRepo.ensureKingdomDefaults(db);
  await campaignRepo.ensureCampaignDefaults(db);
  await grantMissingBossTrophies(db);
  const forge = await kingdomRepo.getForgeLevel(db);
  const gold = await rpgRepo.getGoldBalance(db);
  const buildingLevels = await kingdomRepo.listBuildingLevels(db);
  const buildings = KINGDOM_BUILDING_IDS.map((id) => {
    const def = KINGDOM_BUILDINGS[id];
    const level = buildingLevels[id] ?? 0;
    const nextLevel = level < def.maxLevel ? ((level + 1) as 1 | 2) : null;
    const upgradeCost = nextLevel ? def.upgradeCost[nextLevel] : null;
    return {
      id,
      label: def.label,
      level,
      maxLevel: def.maxLevel,
      levelLabel: def.levelLabels[level] ?? def.levelLabels[0]!,
      nextLevel,
      upgradeCost,
      canUpgrade: !!(nextLevel && upgradeCost !== null && gold >= upgradeCost),
      effectSummary: def.effectSummary(level),
      nextEffectSummary: nextLevel != null ? def.effectSummary(nextLevel) : null,
    };
  });
  const combat = await kingdomRepo.getCombatState(db);
  seedCombatFxPlayedKeys(combat.fxPlayedKeys);
  const profile = await profileRepo.getProfile(db);
  const classId = (profile?.classId ?? 'rodeur') as ClassId;
  const nextLevel = forge.level < FORGE_MAX_LEVEL ? ((forge.level + 1) as 1 | 2) : null;
  const upgradeCost = nextLevel ? FORGE_UPGRADE_COST[nextLevel] : null;
  const campaignProgress = await campaignRepo.getCampaignProgress(db);
  const campaignStages = campaignRepo.buildStageBoard(campaignProgress);
  const inv = await db.getFirstAsync<{ quantity: number }>(
    'SELECT quantity FROM inventory_items WHERE item_id = ?',
    CAMPAIGN_TROPHY_ITEM_ID,
  );
  const potionStocks: Record<CombatPotionId, number> = {
    potion_heal: 0,
    potion_focus: 0,
    potion_guard: 0,
  };
  for (const p of COMBAT_POTIONS) {
    potionStocks[p.id] = await potionStock(db, p.id);
  }
  return {
    forge: {
      level: forge.level,
      label: FORGE_LEVEL_LABELS[forge.level] ?? FORGE_LEVEL_LABELS[0],
      nextLevel,
      upgradeCost,
      damageBonus: forge.level * FORGE_DAMAGE_PER_LEVEL,
      baseDamagePreview: previewForgeDamageBonus(forge.level),
    },
    buildings,
    combatBonuses: await getKingdomCombatBonuses(db),
    gold,
    combat,
    potionStocks,
    classId,
    canUpgrade: !!(nextLevel && upgradeCost !== null && gold >= upgradeCost),
    hasTrophy: combat.firstWinRewarded,
    enemies: Object.values(ARENA_ENEMY_DEFS).map((e) => ({ id: e.id, name: e.name, baseHp: e.baseHp })),
    campaign: {
      zoneName: regionForStageNumber(campaignProgress.highestUnlocked).name,
      legacyZoneName: ELORIA_CAMPAIGN_ZONE,
      regions: ELORIA_REGIONS.map((r) => ({
        id: r.id,
        name: r.name,
        stageStart: r.stageNumberStart,
        stageEnd: r.stageNumberStart + 9,
        unlocked: campaignProgress.highestUnlocked >= r.stageNumberStart,
        cleared: campaignProgress.highestUnlocked > r.stageNumberStart + 9,
      })),
      stages: campaignStages,
      highestUnlocked: campaignProgress.highestUnlocked,
      clearedStageCount: campaignProgress.clearedStageIds.length,
      hasCampaignTrophy: !!inv,
      activeStageId:
        combat.combatMode === 'campaign' && combat.active && !combat.outcome ? combat.campaignStageId : null,
      canResumeCampaign:
        combat.combatMode === 'campaign' && (combat.active || !!combat.outcome) && !!combat.campaignStageId,
    },
  };
}

export type ForgeUpgradeResult = {
  ok: boolean;
  code?: string;
  message: string;
  status?: 'spent' | 'duplicate' | 'inconsistent';
};

export async function confirmBuildingUpgrade(
  db: Db,
  buildingId: KingdomBuildingId,
  expectedCurrentLevel: number,
): Promise<ForgeUpgradeResult> {
  const def = KINGDOM_BUILDINGS[buildingId];
  if (!def) {
    return { ok: false, code: 'invalid_level', message: 'Bâtiment inconnu.', status: 'inconsistent' };
  }
  if (!Number.isInteger(expectedCurrentLevel) || expectedCurrentLevel < 0 || expectedCurrentLevel > def.maxLevel) {
    return { ok: false, code: 'invalid_level', message: 'Niveau invalide.', status: 'inconsistent' };
  }
  let result: ForgeUpgradeResult = { ok: false, message: 'Impossible.' };
  await db.withExclusiveTransactionAsync(async (tx) => {
    const state = await kingdomRepo.getBuildingLevel(tx, buildingId);
    if (state.level !== expectedCurrentLevel) {
      result = {
        ok: false,
        code: 'level_mismatch',
        message: `${def.label} : niveau ${state.level} (attendu ${expectedCurrentLevel}). Rafraîchis et réessaie.`,
        status: 'inconsistent',
      };
      return;
    }
    if (state.level >= def.maxLevel) {
      result = { ok: false, code: 'max_level', message: `${def.label} est déjà au maximum.` };
      return;
    }
    const next = (state.level + 1) as 1 | 2;
    const cost = def.upgradeCost[next];
    const key = buildingUpgradeKey(buildingId, next);
    const spent = await rpgRepo.spendGold(tx, cost, `${buildingId} upgrade ${next}`, key);
    if (spent === 'insufficient') {
      result = { ok: false, code: 'insufficient', message: `Il manque de l'or (${cost} requis).` };
      return;
    }
    if (spent === 'duplicate') {
      const current = await kingdomRepo.getBuildingLevel(tx, buildingId);
      if (current.level >= next) {
        result = {
          ok: true,
          code: 'duplicate',
          message: `${def.label} déjà au niveau ${current.level}.`,
          status: 'duplicate',
        };
        return;
      }
      result = {
        ok: false,
        code: 'inconsistent',
        message: 'Dépense déjà enregistrée mais le niveau est incohérent.',
        status: 'inconsistent',
      };
      return;
    }
    const now = new Date().toISOString();
    await kingdomRepo.setBuildingLevel(tx, buildingId, next, now);
    result = {
      ok: true,
      message: `${def.levelLabels[next]} — ${def.effectSummary(next)}.`,
      status: 'spent',
    };
  });
  return result;
}

export async function confirmForgeUpgrade(
  db: Db,
  expectedCurrentLevel: number,
): Promise<ForgeUpgradeResult> {
  return confirmBuildingUpgrade(db, 'forge', expectedCurrentLevel);
}

async function resolveProfileClass(db: Conn): Promise<ClassId> {
  const p = await profileRepo.getProfile(db);
  return (p?.classId ?? 'rodeur') as ClassId;
}

async function buildCombatStatsSnapshot(db: Conn, classId: ClassId): Promise<CombatDerivedStats> {
  const bonuses = await getKingdomCombatBonuses(db);
  const equipped = await listEquippedForgePieces(db);
  const equipment = sumEquipmentStats(
    equipped.map((e) => ({ catalogId: e.catalogId, upgradeLevel: e.upgradeLevel })),
  );
  const board = await getHeroSkillBoard(db, classId);
  return resolveHeroCombatStats(bonuses, equipment, classId, board.aggregatedEffect);
}

function combatStatsForTurn(stored: Awaited<ReturnType<typeof kingdomRepo.getCombatState>>, classId: ClassId): CombatDerivedStats {
  if (stored.combatStats) return stored.combatStats;
  return combatStatsFromBonuses(
    { forgeLevel: 0, bastionLevel: 0, rempartsLevel: 0, trainingLevel: 0 },
    classId,
  );
}

function resolveArenaEnemyId(id?: string): ArenaEnemyId {
  return id === 'mist_wolf' ? 'mist_wolf' : THORN_GUARDIAN_ID;
}

function activeCombatBlocksNew(stored: Awaited<ReturnType<typeof kingdomRepo.getCombatState>>): boolean {
  return stored.active && !stored.outcome;
}

const TRAINING_ENEMY_ID = MIST_WOLF_ID;

export async function startTrainingCombat(db: Db): Promise<{ ok: boolean; code?: string; message: string }> {
  let result: { ok: boolean; code?: string; message: string } = { ok: false, message: 'Entraînement indisponible.' };
  await db.withExclusiveTransactionAsync(async (tx) => {
    const levels = await kingdomRepo.listBuildingLevels(tx);
    if ((levels.training ?? 0) < 1) {
      result = {
        ok: false,
        code: 'no_gym',
        message: 'Améliore la cour d’entraînement ici (niv. 1) avant de combattre.',
      };
      return;
    }
    const stored = await kingdomRepo.getCombatState(tx);
    if (activeCombatBlocksNew(stored)) {
      if (stored.combatMode === 'training') {
        result = { ok: true, message: 'Reprise de l’entraînement — aucun or ni progression campagne.' };
        return;
      }
      if (stored.combatMode === 'campaign') {
        result = {
          ok: false,
          code: 'campaign_active',
          message: 'Une étape de campagne est en cours — termine-la avant l’entraînement.',
        };
        return;
      }
      result = { ok: false, code: 'arena_active', message: 'Un autre combat est actif — termine-le d’abord.' };
      return;
    }
    const classId = await resolveProfileClass(tx);
    const stats = await buildCombatStatsSnapshot(tx, classId);
    const snap = createInitialCombat(
      stats,
      TRAINING_ENEMY_ID,
      'Terrain d’entraînement — concentration uniquement, sans récompense.',
      classId,
    );
    const now = new Date().toISOString();
    await kingdomRepo.saveCombatState(tx, {
      ...snap,
      active: true,
      potionsUsed: 0,
      firstWinRewarded: stored.firstWinRewarded,
      combatMode: 'training',
      campaignStageId: null,
      updatedAt: now,
      combatStats: stats,
    });
    result = { ok: true, message: 'Entraînement : enchaîne tes tours pour muscler ta concentration.' };
  });
  return result;
}

export async function startCombat(db: Db, enemyId?: ArenaEnemyId): Promise<{ ok: boolean; code?: string; message: string }> {
  const target = resolveArenaEnemyId(enemyId);
  let result: { ok: boolean; code?: string; message: string } = { ok: false, message: 'Combat indisponible.' };
  await db.withExclusiveTransactionAsync(async (tx) => {
    const stored = await kingdomRepo.getCombatState(tx);
    if (activeCombatBlocksNew(stored)) {
      if (stored.combatMode === 'campaign') {
        result = {
          ok: false,
          code: 'campaign_active',
          message: 'Une étape de campagne est en cours — reprends-la ou termine le combat.',
        };
        return;
      }
      if (stored.combatMode === 'training') {
        result = {
          ok: false,
          code: 'training_active',
          message: 'Entraînement en cours — ouvre la cour d’entraînement pour reprendre.',
        };
        return;
      }
      result = {
        ok: true,
        message: `Reprise du combat contre ${enemyDisplayName(stored.enemyId)}.`,
      };
      return;
    }
    const classId = await resolveProfileClass(tx);
    const stats = await buildCombatStatsSnapshot(tx, classId);
    const snap = createInitialCombat(stats, target, undefined, classId);
    const now = new Date().toISOString();
    await kingdomRepo.saveCombatState(tx, {
      ...snap,
      active: true,
      potionsUsed: 0,
      firstWinRewarded: stored.firstWinRewarded,
      combatMode: 'arena',
      campaignStageId: null,
      updatedAt: now,
      combatStats: stats,
    });
    result = { ok: true, message: `${enemyDisplayName(target)} t'attend à l'arène.` };
  });
  return result;
}

export async function startCampaignCombat(
  db: Db,
  stageId: string,
): Promise<{ ok: boolean; code?: string; message: string }> {
  const stage = stageById(stageId);
  if (!stage) return { ok: false, code: 'unknown_stage', message: 'Étape inconnue.' };

  let result: { ok: boolean; code?: string; message: string } = { ok: false, message: 'Combat indisponible.' };
  await db.withExclusiveTransactionAsync(async (tx) => {
    const progress = await campaignRepo.getCampaignProgress(tx);
    const cleared = progress.clearedStageIds.includes(stage.id);
    const status = campaignRepo.stageStatus(progress, stage.number, cleared);
    if (status === 'locked') {
      result = { ok: false, code: 'locked', message: 'Cette étape est encore verrouillée.' };
      return;
    }

    const stored = await kingdomRepo.getCombatState(tx);
    if (activeCombatBlocksNew(stored)) {
      if (stored.combatMode === 'campaign' && stored.campaignStageId === stageId) {
        result = {
          ok: true,
          message: `Reprise — ${stage.name} (${enemyDisplayName(stored.enemyId)}).`,
        };
        return;
      }
      if (stored.combatMode === 'arena' || stored.combatMode === 'training') {
        result = {
          ok: false,
          code: 'arena_active',
          message:
            stored.combatMode === 'training'
              ? 'Un entraînement est en cours — termine-le avant la campagne.'
              : 'Un combat d\'arène est en cours — termine-le avant la campagne.',
        };
        return;
      }
      result = {
        ok: false,
        code: 'other_campaign',
        message: 'Un autre combat de campagne est actif.',
      };
      return;
    }

    if (
      stored.combatMode === 'campaign' &&
      stored.campaignStageId === stageId &&
      stored.active &&
      !stored.outcome
    ) {
      result = { ok: true, message: `Reprise — ${stage.name}.` };
      return;
    }

    const classId = await resolveProfileClass(tx);
    const stats = await buildCombatStatsSnapshot(tx, classId);
    const snap = createInitialCombat(
      stats,
      stage.enemyId as EnemyId,
      `${stage.name} — ${enemyDisplayName(stage.enemyId as EnemyId)}.`,
      classId,
    );
    const now = new Date().toISOString();
    await kingdomRepo.saveCombatState(tx, {
      ...snap,
      active: true,
      potionsUsed: 0,
      firstWinRewarded: stored.firstWinRewarded,
      combatMode: 'campaign',
      campaignStageId: stageId,
      updatedAt: now,
      combatStats: stats,
    });
    result = { ok: true, message: `Campagne : ${stage.name} — ${snap.log[0] ?? 'Combat engagé.'}` };
  });
  return result;
}

async function applyCampaignVictory(
  tx: SqlRunner,
  stageId: string,
  now: string,
): Promise<{ trophyLine: string }> {
  const stage = stageById(stageId);
  if (!stage) return { trophyLine: '' };

  const progress = await campaignRepo.getCampaignProgress(tx);
  const nextProgress = campaignRepo.recordStageOutcome(progress, stageId, 'victory', now);
  await campaignRepo.saveCampaignProgress(tx, nextProgress);

  let trophyLine = '';
  const trophyDef = REGIONAL_BOSS_TROPHY_BY_STAGE[stage.number];
  if (trophyDef) {
    const tr = await rpgRepo.grantItemOnce(tx, trophyDef.itemId);
    if (tr === 'granted') trophyLine = ` ${trophyDef.grantMessage}`;
  }
  return { trophyLine };
}

async function applyCampaignDefeat(tx: SqlRunner, stageId: string, now: string): Promise<void> {
  const progress = await campaignRepo.getCampaignProgress(tx);
  const nextProgress = campaignRepo.recordStageOutcome(progress, stageId, 'defeat', now);
  await campaignRepo.saveCampaignProgress(tx, nextProgress);
}

export type CombatFreshFxPlayback = {
  updatedAt: string;
  turnNumber: number;
  fxSequence: CombatFxPulse[] | null;
  outcome: CombatOutcome | null;
};

export async function persistCombatFxPlayedKeys(db: Db, keys: string[]): Promise<void> {
  const unique = [...new Set(keys.map(String).filter(Boolean))];
  if (!unique.length) return;
  await db.withExclusiveTransactionAsync(async (tx) => {
    const stored = await kingdomRepo.getCombatState(tx);
    const fxPlayedKeys = mergeFxPlayedKeys(stored.fxPlayedKeys, ...unique);
    await kingdomRepo.saveCombatState(tx, { ...stored, fxPlayedKeys });
  });
  seedCombatFxPlayedKeys(unique);
}

export async function performCombatAction(
  db: Db,
  action: CombatAction,
  clientTurn: number,
  clientRevision: string,
): Promise<{ ok: boolean; code?: string; message: string; fxPlayback?: CombatFreshFxPlayback }> {
  let result: {
    ok: boolean;
    code?: string;
    message: string;
    fxPlayback?: CombatFreshFxPlayback;
  } = { ok: false, message: 'Action impossible.' };
  await db.withExclusiveTransactionAsync(async (tx) => {
    const stored = await kingdomRepo.getCombatState(tx);
    if (!stored.active || stored.outcome) {
      result = { ok: false, message: 'Aucun combat actif.' };
      return;
    }
    if (stored.turnNumber !== clientTurn || stored.updatedAt !== clientRevision) {
      result = {
        ok: false,
        code: 'stale',
        message: 'Tour déjà résolu — le combat a avancé, réessaie.',
      };
      return;
    }
    if (action === 'skill' && !skillAffordable(stored)) {
      result = { ok: false, code: 'no_concentration', message: 'Concentration insuffisante pour la compétence.' };
      return;
    }
    const classId = await resolveProfileClass(tx);
    const stats = combatStatsForTurn(stored, classId);
    if (action === 'ultimate' && !ultimateReady(stored, stats)) {
      result = { ok: false, code: 'ultimate_locked', message: 'Ultime indisponible — remplis la jauge et débloque-le dans l’arbre.' };
      return;
    }
    const potionActions = new Set(['potion_heal', 'potion_focus', 'potion_guard']);
    let potionsUsed = stored.potionsUsed ?? 0;
    if (potionActions.has(action)) {
      if (potionsUsed >= COMBAT_POTION_LIMIT) {
        result = { ok: false, code: 'potion_limit', message: `Limite de ${COMBAT_POTION_LIMIT} potions par combat.` };
        return;
      }
      if (stored.combatMode === 'training') {
        potionsUsed += 1;
      } else {
        const consumed = await consumePotionFromInventory(tx, action as 'potion_heal' | 'potion_focus' | 'potion_guard');
        if (!consumed) {
          result = { ok: false, code: 'no_potion', message: 'Inventaire vide — craft une potion à la forge.' };
          return;
        }
        potionsUsed += 1;
      }
    }
    const updated = applyPlayerAction(stored, action, stats);
    const now = new Date().toISOString();
    const next = {
      ...updated,
      active: !updated.outcome,
      firstWinRewarded: stored.firstWinRewarded,
      combatMode: stored.combatMode,
      campaignStageId: stored.campaignStageId,
      potionsUsed,
      updatedAt: now,
      combatStats: stored.combatStats ?? stats,
      fxPlayedKeys: stored.fxPlayedKeys ?? [],
    };

    const fxPlayback: CombatFreshFxPlayback = {
      updatedAt: now,
      turnNumber: updated.turnNumber,
      fxSequence: updated.fxSequence ?? null,
      outcome: updated.outcome ?? null,
    };

    let rewardExtra = '';
    if (
      updated.outcome === 'victory' &&
      stored.combatMode === 'arena' &&
      !stored.firstWinRewarded
    ) {
      const banner = await rpgRepo.grantItemOnce(tx, FIRST_WIN_ITEM_ID);
      if (banner === 'granted') next.firstWinRewarded = true;
    } else if (stored.firstWinRewarded) {
      next.firstWinRewarded = true;
    }

    if (updated.outcome === 'victory' && stored.combatMode === 'campaign' && stored.campaignStageId) {
      const { trophyLine } = await applyCampaignVictory(tx, stored.campaignStageId, now);
      rewardExtra = trophyLine ? ` ${trophyLine}` : ' Progression enregistrée.';
    } else if (updated.outcome === 'defeat' && stored.combatMode === 'campaign' && stored.campaignStageId) {
      await applyCampaignDefeat(tx, stored.campaignStageId, now);
    }

    await kingdomRepo.saveCombatState(tx, next);
    if (updated.outcome === 'victory' || updated.outcome === 'defeat') {
      if (stored.combatMode === 'arena') {
        await combatVictoryRepo.logCombatOutcome(tx, stored.enemyId, updated.outcome, now);
      }
    }
    const last = updated.log[updated.log.length - 1] ?? '';
    if (updated.outcome === 'victory' && stored.combatMode === 'training') {
      result = {
        ok: true,
        message: `${last} Entraînement terminé — aucun or gagné, concentration révisée.`,
        fxPlayback,
      };
    } else if (updated.outcome === 'victory' && stored.combatMode === 'arena' && !stored.firstWinRewarded) {
      result = {
        ok: true,
        message: `${last} Bannière du bastion ajoutée à l'inventaire.`,
        fxPlayback,
      };
    } else if (updated.outcome === 'victory' && stored.combatMode === 'campaign') {
      result = { ok: true, message: `${last}${rewardExtra}`, fxPlayback };
    } else if (updated.outcome === 'defeat') {
      result = { ok: true, message: `${last} Tu peux réessayer.`, fxPlayback };
    } else {
      result = { ok: true, message: last, fxPlayback };
    }
  });
  return result;
}

export async function dismissCombat(db: Db): Promise<void> {
  await db.withExclusiveTransactionAsync(async (tx) => {
    const stored = await kingdomRepo.getCombatState(tx);
    if (!stored.outcome) return;
    const now = new Date().toISOString();
    const classId = await resolveProfileClass(tx);
    const stats = await buildCombatStatsSnapshot(tx, classId);
    if (stored.combatMode === 'campaign' && stored.campaignStageId) {
      await kingdomRepo.saveCombatState(tx, {
        ...createInitialCombat(stats, stored.enemyId, undefined, classId),
        active: false,
        potionsUsed: 0,
        firstWinRewarded: stored.firstWinRewarded,
        combatMode: 'campaign',
        campaignStageId: stored.campaignStageId,
        updatedAt: now,
        combatStats: null,
      });
    } else if (stored.combatMode === 'training') {
      await kingdomRepo.saveCombatState(tx, {
        ...createInitialCombat(stats, stored.enemyId as ArenaEnemyId, undefined, classId),
        active: false,
        potionsUsed: 0,
        firstWinRewarded: stored.firstWinRewarded,
        combatMode: 'training',
        campaignStageId: null,
        updatedAt: now,
        combatStats: null,
      });
    } else {
      await kingdomRepo.saveCombatState(tx, {
        ...createInitialCombat(stats, stored.enemyId as ArenaEnemyId, undefined, classId),
        active: false,
        potionsUsed: 0,
        firstWinRewarded: stored.firstWinRewarded,
        combatMode: 'arena',
        campaignStageId: null,
        updatedAt: now,
        combatStats: null,
      });
    }
  });
}

export function skillNameForClass(classId: ClassId): string {
  switch (classId) {
    case 'rodeur':
      return 'Tir précis';
    case 'gardien':
      return 'Rempart';
    case 'sage':
      return 'Soin des branches';
    case 'artisan':
      return 'Coup de forge';
    default:
      return 'Compétence';
  }
}