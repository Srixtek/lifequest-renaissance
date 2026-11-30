import type { ClassId } from '../models/types';
import { ELORIA_CAMPAIGN_STAGES } from '../../data/content/eloriaCampaign';
import {
  applyPlayerAction,
  createInitialCombat,
  skillAffordable,
  ultimateReady,
  type CombatDerivedStats,
} from './combatEngine';
import { FORGE_EQUIPMENT } from '../../data/content/forgeEquipmentCatalog';
import { sumEquipmentStats } from './heroCombatStats';
import type { KingdomCombatBonuses } from '../../data/content/kingdomBuildings';
import { resolveHeroCombatStats } from './heroCombatStats';
import { buildSkillBoard } from '../services/heroSkillService';
import { HERO_SKILL_TREES, heroSkillPointsBudget } from '../../data/content/heroSkillTree';

const MILESTONES = [20, 40, 60, 80, 90, 100] as const;

function autoUnlockedNodes(classId: ClassId, level: number): string[] {
  const budget = heroSkillPointsBudget(level);
  const tree = HERO_SKILL_TREES[classId];
  const unlocked: string[] = [];
  let spent = 0;
  for (const node of tree) {
    if (spent + node.cost > budget) break;
    if (node.requires.every((r) => unlocked.includes(r))) {
      unlocked.push(node.id);
      spent += node.cost;
    }
  }
  return unlocked;
}

function accessibleGearForLevel(level: number) {
  const upgradeLevel = Math.min(3, Math.max(0, Math.floor(level / 12)));
  const pieces = FORGE_EQUIPMENT.filter(
    (def) => (def.minCampaignStage ?? 0) <= level && def.rarity !== 'rare',
  )
    .slice(0, 6)
    .map((def) => ({ catalogId: def.id, upgradeLevel }));
  return sumEquipmentStats(pieces);
}

function statsForLevel(classId: ClassId, level: number, bonuses: KingdomCombatBonuses): CombatDerivedStats {
  const board = buildSkillBoard(classId, level, autoUnlockedNodes(classId, level));
  const equipment = accessibleGearForLevel(level);
  return resolveHeroCombatStats(bonuses, equipment, classId, board.aggregatedEffect);
}

function pickAction(
  classId: ClassId,
  state: ReturnType<typeof createInitialCombat>,
  stats: CombatDerivedStats,
  potionsLeft: { n: number },
) {
  if (ultimateReady(state, stats)) return 'ultimate' as const;
  if (potionsLeft.n > 0 && state.heroHp < state.heroHpMax * 0.38) {
    potionsLeft.n -= 1;
    return 'potion_heal' as const;
  }
  if (state.enemyIntent === 'heavy' && state.heroHp < state.heroHpMax * 0.45) return 'defend' as const;
  if (skillAffordable(state) && (classId === 'sage' ? state.heroHp < 28 : true)) return 'skill' as const;
  return state.enemyIntent === 'brace' ? ('defend' as const) : ('attack' as const);
}

export function simulateStageClears(
  classId: ClassId,
  level: number,
  bonuses: KingdomCombatBonuses,
  maxStages = 100,
): { cleared: number; milestones: Record<number, boolean> } {
  let cleared = 0;
  const milestones: Record<number, boolean> = {};
  const stats = statsForLevel(classId, level, bonuses);
  for (const stage of ELORIA_CAMPAIGN_STAGES) {
    if (stage.number > maxStages) break;
    let state = createInitialCombat(stats, stage.enemyId as any, undefined, classId);
    const potionsLeft = { n: 3 };
    let guard = 0;
    while (!state.outcome && guard < 80) {
      state = applyPlayerAction(state, pickAction(classId, state, stats, potionsLeft), stats);
      guard += 1;
    }
    if (state.outcome === 'victory') {
      cleared = stage.number;
      if ((MILESTONES as readonly number[]).includes(stage.number)) milestones[stage.number] = true;
    } else {
      break;
    }
  }
  return { cleared, milestones };
}

export function balanceReportForClasses(level: number) {
  const bonuses: KingdomCombatBonuses = { forgeLevel: 1, bastionLevel: 1, rempartsLevel: 1, trainingLevel: 1 };
  const classes: ClassId[] = ['rodeur', 'gardien', 'sage', 'artisan'];
  return Object.fromEntries(classes.map((c) => [c, simulateStageClears(c, level, bonuses)]));
}

/** Feasibility campagne 100 — équip/compétences via arbre auto au niveau indiqué. */
export function campaignEndFeasibilitySummary(): {
  levels: number[];
  maxCleared: number;
  byClass: Record<ClassId, number>;
} {
  const levels = [20, 30, 40, 50];
  const bonuses: KingdomCombatBonuses = { forgeLevel: 2, bastionLevel: 2, rempartsLevel: 2, trainingLevel: 2 };
  const classes: ClassId[] = ['rodeur', 'gardien', 'sage', 'artisan'];
  const byClass = Object.fromEntries(classes.map((c) => [c, 0])) as Record<ClassId, number>;
  let maxCleared = 0;
  for (const level of levels) {
    for (const c of classes) {
      const { cleared } = simulateStageClears(c, level, bonuses, 100);
      byClass[c] = Math.max(byClass[c] ?? 0, cleared);
      maxCleared = Math.max(maxCleared, cleared);
    }
  }
  return { levels, maxCleared, byClass };
}