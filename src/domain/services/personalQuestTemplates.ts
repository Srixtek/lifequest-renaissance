import type { RenewableQuestTemplate } from '../../data/content/renewableQuestTemplates';
import type { RenewableQuestRow } from '../../data/db/repositories/renewableQuestRepo';
import { parsePersonalQuestMeta } from './personalQuestEvidence';

import { PERSONAL_QUEST_STUB_TEMPLATE } from '../../data/content/renewableQuestTemplates';

export const PERSONAL_QUEST_TEMPLATE_ID = PERSONAL_QUEST_STUB_TEMPLATE.id;

export function templateForPersonalRow(row: RenewableQuestRow): RenewableQuestTemplate | null {
  const meta = parsePersonalQuestMeta(row.progressJson);
  if (!meta) return null;
  return {
    id: PERSONAL_QUEST_TEMPLATE_ID,
    category: 'habitudes',
    title: meta.title,
    description: meta.description ?? '',
    objective: meta.objective,
    rewardGold: row.rewardGold,
    proof: 'personal_quest',
    difficulty: meta.difficultyLabel,
    durationLabel: meta.durationLabel,
    nextStep: meta.nextStep,
    targetDurationSec: meta.timerTargetSec,
    activityId: meta.activityId,
  };
}