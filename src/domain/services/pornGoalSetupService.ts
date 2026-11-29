import type { Db } from '../../data/db/client';
import * as goalRepo from '../../data/db/repositories/goalRepo';
import { GOAL_TEMPLATES } from '../../data/content/goalTemplates';
import { createHabitGoal } from './goalLifecycleService';
import type { GoalTier } from '../models/types';

/**
 * Active l'objectif chrono pornographie sans toucher aux objectifs masturbation (`freq_regulation`).
 */
export async function ensurePornAbstinenceGoal(db: Db): Promise<{ goalId: string; created: boolean }> {
  const existing = await goalRepo.findActiveByTemplateId(db, 'porn_abstinence');
  if (existing) return { goalId: existing.id, created: false };

  const tpl = GOAL_TEMPLATES.find((t) => t.id === 'porn_abstinence');
  if (!tpl) throw new Error('porn_abstinence template missing');

  const plan = {
    title: tpl.title,
    kind: tpl.kind,
    unit: tpl.unit,
    followWithoutXp: false,
    scheduleKind: tpl.scheduleKind,
    weeklyTargetCount: tpl.weeklyTargetCount,
    defaultTarget: tpl.targetValue,
    templateId: tpl.id,
    sensitive: !!tpl.sensitive,
    neutralNote: tpl.neutralNote,
    measureMode: false,
  };
  const goalId = await createHabitGoal(db, plan, null, tpl.defaultTier as GoalTier);
  return { goalId, created: true };
}