/** Barème centralisé quêtes personnelles indépendantes (V1-11F). */

export type PersonalQuestDifficulty = 'facile' | 'moyen' | 'difficile';

export const PERSONAL_QUEST_BASE_GOLD: Record<PersonalQuestDifficulty, number> = {
  facile: 4,
  moyen: 8,
  difficile: 12,
};

export function personalQuestConfiguredGold(difficulty: PersonalQuestDifficulty): number {
  return PERSONAL_QUEST_BASE_GOLD[difficulty];
}