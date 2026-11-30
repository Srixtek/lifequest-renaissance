import {
  FORGE_BUILDING_ID,
  FORGE_DAMAGE_PER_LEVEL,
  FORGE_LEVEL_LABELS,
  FORGE_MAX_LEVEL,
  FORGE_UPGRADE_COST,
} from './kingdom';

export const KINGDOM_BUILDING_IDS = ['bastion', 'forge', 'remparts', 'training'] as const;
export type KingdomBuildingId = (typeof KINGDOM_BUILDING_IDS)[number];

export const BUILDING_MAX_LEVEL = 2;
export const BUILDING_UPGRADE_COST: Record<1 | 2, number> = { 1: 10, 2: 20 };

export interface KingdomBuildingDef {
  id: KingdomBuildingId;
  label: string;
  maxLevel: number;
  levelLabels: Record<number, string>;
  upgradeCost: Record<1 | 2, number>;
  /** Court effet gameplay (combat), sans or passif. */
  effectSummary: (level: number) => string;
}

export const KINGDOM_BUILDINGS: Record<KingdomBuildingId, KingdomBuildingDef> = {
  bastion: {
    id: 'bastion',
    label: 'Bastion',
    maxLevel: BUILDING_MAX_LEVEL,
    levelLabels: {
      0: 'Ruines du bastion',
      1: 'Murailles relevées',
      2: 'Citadelle fortifiée',
    },
    upgradeCost: BUILDING_UPGRADE_COST,
    effectSummary: (lv) => `+${lv * 2} PV max au combat`,
  },
  forge: {
    id: 'forge',
    label: 'Forge',
    maxLevel: FORGE_MAX_LEVEL,
    levelLabels: FORGE_LEVEL_LABELS,
    upgradeCost: FORGE_UPGRADE_COST,
    effectSummary: (lv) => `+${lv * FORGE_DAMAGE_PER_LEVEL} dégâts au combat`,
  },
  remparts: {
    id: 'remparts',
    label: 'Remparts',
    maxLevel: BUILDING_MAX_LEVEL,
    levelLabels: {
      0: 'Brèches ouvertes',
      1: 'Remparts consolidés',
      2: 'Remparts de pierre',
    },
    upgradeCost: BUILDING_UPGRADE_COST,
    effectSummary: (lv) => `Défense renforcée (niv. ${lv})`,
  },
  training: {
    id: 'training',
    label: 'Entraînement',
    maxLevel: BUILDING_MAX_LEVEL,
    levelLabels: {
      0: 'Cour déserte',
      1: "Cour d'entraînement",
      2: "Maître d'armes",
    },
    upgradeCost: BUILDING_UPGRADE_COST,
    effectSummary: (lv) => `+${lv} concentration de départ`,
  },
};

export function buildingUpgradeKey(buildingId: KingdomBuildingId, level: number): string {
  return `building:${buildingId}:level:${level}`;
}

export { FORGE_BUILDING_ID };

export interface KingdomCombatBonuses {
  forgeLevel: number;
  bastionLevel: number;
  rempartsLevel: number;
  trainingLevel: number;
}

export function combatBonusesFromLevels(levels: Record<KingdomBuildingId, number>): KingdomCombatBonuses {
  return {
    forgeLevel: levels.forge ?? 0,
    bastionLevel: levels.bastion ?? 0,
    rempartsLevel: levels.remparts ?? 0,
    trainingLevel: levels.training ?? 0,
  };
}