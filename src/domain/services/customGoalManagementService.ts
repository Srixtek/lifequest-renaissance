import type { Db } from '../../data/db/client';
import * as goalRepo from '../../data/db/repositories/goalRepo';
import { scheduleVersionUpdate } from './goalLifecycleService';
import {
  encodeCustomGoalNotes,
  parseCustomGoalNotes,
  resolveCustomGoalSchedule,
  type CustomGoalFrequency,
  type CustomGoalPresentationMeta,
} from './customGoalSchedule';
import { createId } from '../../utils/id';

export async function pauseCustomGoal(db: Db, goalId: string, paused: boolean): Promise<void> {
  await goalRepo.setGoalStatus(db, goalId, paused ? 'paused' : 'active');
}

export async function archiveCustomGoal(db: Db, goalId: string): Promise<void> {
  await goalRepo.setGoalStatus(db, goalId, 'archived');
}

export type UpdateCustomGoalInput = {
  title?: string;
  presentation?: CustomGoalPresentationMeta;
  frequency?: CustomGoalFrequency;
  weeklyTargetCount?: number | null;
  targetValue?: number | null;
  effectiveEndLocal?: string | null;
};

/** Habitudes perso (templateId null) — historique de suivi inchangé. */
export async function updateCustomGoalDefinition(
  db: Db,
  goalId: string,
  todayLocal: string,
  patch: UpdateCustomGoalInput,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const goals = await goalRepo.listGoals(db, true);
  const goal = goals.find((g) => g.id === goalId);
  if (!goal || goal.templateId != null) return { ok: false, error: 'Habitude personnalisée introuvable.' };
  const ver = await goalRepo.getCurrentVersion(db, goalId);
  if (!ver) return { ok: false, error: 'Version active introuvable.' };

  const title = patch.title?.trim();
  if (patch.title !== undefined && !title) return { ok: false, error: 'Nom requis.' };

  if (title && title !== goal.title) {
    await db.runAsync(`UPDATE goal_definitions SET title = ? WHERE id = ?`, title, goalId);
  }

  let notes = ver.notes;
  if (patch.presentation) {
    const { userNote } = parseCustomGoalNotes(ver.notes);
    notes = encodeCustomGoalNotes({ ...parseCustomGoalNotes(ver.notes).meta, ...patch.presentation }, userNote);
  }

  if (patch.effectiveEndLocal !== undefined && patch.effectiveEndLocal) {
    const open = await goalRepo.getCurrentVersion(db, goalId);
    if (open) await goalRepo.closeVersion(db, open.id, patch.effectiveEndLocal);
  }

  const versionPatch: { targetValue?: number; weeklyTargetCount?: number } = {};
  if (patch.targetValue !== undefined && patch.targetValue != null) {
    versionPatch.targetValue = patch.targetValue;
  }
  if (patch.frequency) {
    const sched = resolveCustomGoalSchedule({
      frequency: patch.frequency,
      weeklyTargetCount: patch.weeklyTargetCount,
    });
    if (sched.scheduleKind !== ver.scheduleKind || sched.weeklyTargetCount !== ver.weeklyTargetCount) {
      const effectiveFrom = todayLocal;
      await db.withExclusiveTransactionAsync(async (tx) => {
        const applying = await goalRepo.getVersionForDate(tx, goalId, todayLocal);
        if (!applying) throw new Error('Version introuvable');
        const open = await goalRepo.getCurrentVersion(tx, goalId);
        if (open && open.effectiveTo == null && open.effectiveFrom <= todayLocal) {
          await goalRepo.closeVersion(tx, open.id, todayLocal);
        }
        await goalRepo.insertGoalVersion(tx, {
          id: createId('gver'),
          goalId,
          version: applying.version + 1,
          tier: applying.tier,
          targetValue: patch.targetValue ?? applying.targetValue,
          scheduleKind: sched.scheduleKind,
          weeklyTargetCount: sched.weeklyTargetCount,
          notes: notes ?? applying.notes,
          effectiveFrom,
          effectiveTo: null,
        });
      });
      return { ok: true };
    }
    if (sched.weeklyTargetCount != null) versionPatch.weeklyTargetCount = sched.weeklyTargetCount;
  }

  if (notes != null && notes !== ver.notes) {
    await goalRepo.patchGoalVersion(db, ver.id, { notes: notes ?? null });
  }

  if (Object.keys(versionPatch).length > 0) {
    await scheduleVersionUpdate(db, goalId, todayLocal, versionPatch);
  }

  return { ok: true };
}

