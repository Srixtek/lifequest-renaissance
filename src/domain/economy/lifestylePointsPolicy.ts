import type { RealActionKind } from '../services/realActionRewardPolicy';
import { REAL_ACTION_BASE_GOLD } from '../services/realActionRewardPolicy';
import type { PersonalQuestDifficulty } from './personalQuestReward';
import { PERSONAL_QUEST_BASE_GOLD } from './personalQuestReward';

/** Barème motivation Lifestyle 02 — version persistée sur chaque ligne ledger. */
export const LIFESTYLE_POINTS_SCALE_VERSION = 1;

export type LifestylePointsCategory =
  | 'sport'
  | 'proches'
  | 'sans_ecran'
  | 'divers'
  | 'alcool'
  | 'vape'
  | 'pornographie'
  | 'objectif_perso'
  | 'mission'
  | 'compensation'
  | 'autre';

const KIND_CATEGORY: Record<RealActionKind, LifestylePointsCategory> = {
  sport_achieved: 'sport',
  sport_walk_free: 'sport',
  sport_free: 'sport',
  proches_call: 'proches',
  divers_activity: 'divers',
  screen_session: 'sans_ecran',
  vape_step: 'vape',
  vape_record: 'vape',
  porn_step: 'pornographie',
  porn_record: 'pornographie',
  adaptive_vape_success: 'vape',
  adaptive_porn_success: 'pornographie',
  craving_success: 'divers',
  alcohol_day_respected: 'alcool',
  alcohol_abstinence_step: 'alcool',
  alcohol_abstinence_record: 'alcool',
};

export function lifestylePointsForActionKind(kind: RealActionKind): number {
  return REAL_ACTION_BASE_GOLD[kind] ?? 0;
}

export function lifestylePointsCategoryForActionKind(kind: RealActionKind): LifestylePointsCategory {
  return KIND_CATEGORY[kind] ?? 'autre';
}

export function lifestylePointsForPersonalDifficulty(d: PersonalQuestDifficulty): number {
  return PERSONAL_QUEST_BASE_GOLD[d];
}

/** Points bonus mission = base éligible × multiplicateur barème quête (1× base). */
export function lifestyleQuestBonusPoints(baseEligible: number): number {
  return Math.max(0, Math.floor(baseEligible));
}