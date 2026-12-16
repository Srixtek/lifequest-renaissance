import { LIFESTYLE_ACHIEVEMENT_STAR_REWARDS_STABLE_V2 } from './lifestyleAchievementStarRewardsStable';

/** Barème points pour la réclamation d’étoiles succès — version persistée sur le ledger. */
export const LIFESTYLE_ACHIEVEMENT_STAR_SCALE_VERSION = 2;

/** Points par indice de palier dans la famille (0 = premier palier). v1 legacy */
const STAR_POINTS_BY_TIER_INDEX_V1: readonly number[] = [10, 15, 20, 25, 30, 35, 40, 50];

export function lifestyleAchievementStarPoints(tierIndex: number, scaleVersion = 1): number {
  if (scaleVersion !== 1) return 0;
  const idx = Math.max(0, Math.floor(tierIndex));
  const table = STAR_POINTS_BY_TIER_INDEX_V1;
  return table[Math.min(idx, table.length - 1)] ?? 10;
}

/** Récompense stable par succès (M5+) — ne dépend plus de l’indice dans la famille. */
export function lifestyleAchievementStarPointsForAchievement(achievementId: string): number {
  const stable = LIFESTYLE_ACHIEVEMENT_STAR_REWARDS_STABLE_V2[achievementId];
  if (stable != null) return stable;
  return 10;
}

export const lifestyleAchievementStarLedgerSuffix = (achievementId: string) => `achievement-star:${achievementId}`;