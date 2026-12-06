import type { Db } from '../../data/db/client';
import * as rpgRepo from '../../data/db/repositories/rpgRepo';
import { confirmBuildingUpgrade, getKingdomView, performCombatAction, startCampaignCombat } from '../../domain/services/kingdomService';
import { confirmForgeCraft, getForgeEquipmentDashboard } from '../../domain/services/forgeEquipmentService';
import { craftCombatPotion } from '../../domain/services/potionService';
import { skillAffordable } from '../../domain/combat/combatEngine';
import type { KingdomBuildingId } from '../../data/content/kingdomBuildings';

export type SpendStrategyId = 'S0_hoard' | 'S1_buildings' | 'S2_forge_potions_combat';

export type RpgSimSnapshot = {
  goldBalance: number;
  level: number;
  totalXp: number;
  shards: number;
  buildings: Record<string, number>;
  campaignHighestUnlocked: number;
  forgedItemCount: number;
};

export async function collectRpgSimSnapshot(db: Db): Promise<RpgSimSnapshot> {
  const ch = await rpgRepo.getCharacter(db);
  const view = await getKingdomView(db);
  const forgeDash = await getForgeEquipmentDashboard(db);
  const forgedItemCount = forgeDash.recipes.filter((r) => r.owned).length;
  const buildings: Record<string, number> = {};
  for (const b of view.buildings) buildings[b.id] = b.level;
  return {
    goldBalance: await rpgRepo.getGoldBalance(db),
    level: ch.level,
    totalXp: ch.totalXp,
    shards: ch.shards,
    buildings,
    campaignHighestUnlocked: view.campaign.highestUnlocked,
    forgedItemCount,
  };
}

async function tryWinCampaignStage(db: Db, stageId: string): Promise<boolean> {
  const start = await startCampaignCombat(db, stageId);
  if (!start.ok) return false;
  let view = await getKingdomView(db);
  let guard = 0;
  while (!view.combat.outcome && guard < 60) {
    const s = view.combat;
    let act: 'attack' | 'defend' | 'skill' = 'attack';
    if (s.enemyIntent === 'heavy') act = 'defend';
    else if (skillAffordable(s)) act = 'skill';
    await performCombatAction(db, act, s.turnNumber, s.updatedAt);
    view = await getKingdomView(db);
    guard += 1;
  }
  return view.combat.outcome === 'victory';
}

const BUILDING_ORDER: KingdomBuildingId[] = ['bastion', 'remparts', 'forge', 'training'];

export async function applySpendStrategyEndOfDay(
  db: Db,
  strategy: SpendStrategyId,
  dayIndex: number,
): Promise<void> {
  if (strategy === 'S0_hoard') return;

  if (strategy === 'S1_buildings') {
    const view = await getKingdomView(db);
    for (const id of BUILDING_ORDER) {
      const b = view.buildings.find((x) => x.id === id);
      if (b?.canUpgrade && b.nextLevel != null) {
        await confirmBuildingUpgrade(db, id, b.level);
        break;
      }
    }
    return;
  }

  if (dayIndex % 3 === 0) {
    await craftCombatPotion(db, 'potion_heal', `sim-pot-${dayIndex}`);
  }
  const gold = await rpgRepo.getGoldBalance(db);
  if (gold >= 8 && dayIndex % 5 === 0) {
    await confirmForgeCraft(db, 'eq_dague_rustique');
  }
  if (dayIndex > 0 && dayIndex % 14 === 0) {
    await tryWinCampaignStage(db, 'eloria_forest_01');
  }
}