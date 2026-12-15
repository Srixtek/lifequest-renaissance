import type { Db } from '../../data/db/client';
import { nowIso } from '../rules/dates';
import * as routinesRepo from '../../data/db/repositories/lifestyleRoutinesRepo';
import type { LifestyleRoutineStepRow, RoutineStepType } from '../../data/db/repositories/lifestyleRoutinesRepo';
import { evaluateLifestyleAchievements } from './lifestyleAchievementService';
import { assertLifestyleWritesAllowed } from './lifestyleWriteGuard';
import { verifyRoutineStepProof } from './routineStepProofService';

export type RoutineStepInput = {
  id?: string;
  stepType: RoutineStepType;
  title: string;
  payload?: Record<string, unknown>;
};

export type RoutineInput = {
  name: string;
  icon: string;
  color: string;
  description?: string | null;
  weekdaysMask: number;
  hintTime?: string | null;
  steps: RoutineStepInput[];
};

function newId(prefix: string): string {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
}

export function weekdayMaskForDays(days: number[]): number {
  let mask = 0;
  for (const d of days) {
    if (d >= 0 && d <= 6) mask |= 1 << d;
  }
  return mask || 127;
}

export function isRoutineScheduledToday(weekdaysMask: number, weekdayIndex: number): boolean {
  return (weekdaysMask & (1 << weekdayIndex)) !== 0;
}

export async function createRoutine(db: Db, input: RoutineInput): Promise<string> {
  const at = nowIso();
  const id = newId('lr');
  const existing = await routinesRepo.listRoutines(db, true);
  await db.withTransactionAsync(async () => {
    await routinesRepo.insertRoutine(db, {
      id,
      name: input.name.trim(),
      icon: input.icon || '☀️',
      color: input.color || '#6B8F71',
      description: input.description?.trim() || null,
      weekdaysMask: input.weekdaysMask,
      hintTime: input.hintTime ?? null,
      status: 'active',
      sortOrder: existing.length,
      createdAt: at,
      updatedAt: at,
      archivedAt: null,
    });
    const steps: LifestyleRoutineStepRow[] = input.steps.map((s, i) => ({
      id: newId('lrs'),
      routineId: id,
      sortOrder: i,
      stepType: s.stepType,
      title: s.title.trim(),
      payloadJson: JSON.stringify(s.payload ?? {}),
    }));
    await routinesRepo.replaceSteps(db, id, steps);
  });
  await evaluateLifestyleAchievements(db);
  return id;
}

export async function updateRoutine(db: Db, routineId: string, input: RoutineInput): Promise<void> {
  const row = await routinesRepo.getRoutine(db, routineId);
  if (!row) throw new Error('Routine introuvable.');
  const at = nowIso();
  await db.withTransactionAsync(async () => {
    await routinesRepo.updateRoutine(db, {
      ...row,
      name: input.name.trim(),
      icon: input.icon,
      color: input.color,
      description: input.description?.trim() || null,
      weekdaysMask: input.weekdaysMask,
      hintTime: input.hintTime ?? null,
      updatedAt: at,
    });
    const existing = await routinesRepo.listSteps(db, routineId);
    const existingIds = new Set(existing.map((s) => s.id));
    const steps: LifestyleRoutineStepRow[] = input.steps.map((s, i) => ({
      id: s.id && existingIds.has(s.id) ? s.id : newId('lrs'),
      routineId,
      sortOrder: i,
      stepType: s.stepType,
      title: s.title.trim(),
      payloadJson: JSON.stringify(s.payload ?? {}),
    }));
    await routinesRepo.replaceSteps(db, routineId, steps);
  });
}

/** Coche automatiquement les étapes dont la preuve métier est déjà satisfaite. */
export async function applyRoutineAutoProofs(db: Db, localDate: string, weekdayIndex: number): Promise<void> {
  const rows = await listTodayRoutines(db, localDate, weekdayIndex);
  for (const { routine, steps, run, doneStepIds } of rows) {
    const activeRun = run ?? (await getOrStartRun(db, routine.id, localDate));
    for (const step of steps) {
      if (doneStepIds.has(step.id)) continue;
      if (step.stepType === 'confirm') continue;
      const proof = await verifyRoutineStepProof(db, step, localDate);
      if (!proof.ok) continue;
      await completeRoutineStep(db, activeRun.id, step.id, { localDate, step, skipProof: true });
    }
    await tryCompleteRoutine(db, activeRun.id, routine.id);
  }
}

export async function setRoutineStatus(
  db: Db,
  routineId: string,
  status: 'active' | 'paused' | 'archived',
): Promise<void> {
  const row = await routinesRepo.getRoutine(db, routineId);
  if (!row) return;
  const at = nowIso();
  await routinesRepo.updateRoutine(db, {
    ...row,
    status,
    archivedAt: status === 'archived' ? at : null,
    updatedAt: at,
  });
}

export async function duplicateRoutine(db: Db, routineId: string): Promise<string> {
  const row = await routinesRepo.getRoutine(db, routineId);
  if (!row) throw new Error('Routine introuvable.');
  const steps = await routinesRepo.listSteps(db, routineId);
  return createRoutine(db, {
    name: `${row.name} (copie)`,
    icon: row.icon,
    color: row.color,
    description: row.description,
    weekdaysMask: row.weekdaysMask,
    hintTime: row.hintTime,
    steps: steps.map((s) => ({
      stepType: s.stepType,
      title: s.title,
      payload: JSON.parse(s.payloadJson) as Record<string, unknown>,
    })),
  });
}

export async function getOrStartRun(db: Db, routineId: string, localDate: string) {
  let run = await routinesRepo.getRunForDate(db, routineId, localDate);
  if (run) return run;
  const at = nowIso();
  const id = newId('lrr');
  await routinesRepo.insertRun(db, {
    id,
    routineId,
    localDate,
    status: 'in_progress',
    startedAt: at,
    completedAt: null,
    createdAt: at,
    updatedAt: at,
  });
  run = await routinesRepo.getRunForDate(db, routineId, localDate);
  return run!;
}

export async function completeRoutineStep(
  db: Db,
  runId: string,
  stepId: string,
  opts?: { localDate?: string; step?: LifestyleRoutineStepRow; skipProof?: boolean },
): Promise<{ ok: true } | { ok: false; message: string }> {
  await assertLifestyleWritesAllowed(db);
  const already = await routinesRepo.listStepStates(db, runId);
  if (already.has(stepId)) return { ok: true };
  if (!opts?.skipProof && opts?.step && opts.localDate) {
    const proof = await verifyRoutineStepProof(db, opts.step, opts.localDate);
    if (!proof.ok) return proof;
  }
  const at = nowIso();
  await routinesRepo.markStepDone(db, runId, stepId, at);
  return { ok: true };
}

export async function tryCompleteRoutine(db: Db, runId: string, routineId: string): Promise<boolean> {
  const run = await routinesRepo.getRunById(db, runId);
  if (!run) return false;
  if (run.status === 'completed') return true;
  const steps = await routinesRepo.listSteps(db, routineId);
  const done = await routinesRepo.listStepStates(db, runId);
  if (steps.length === 0 || steps.some((s) => !done.has(s.id))) return false;
  const at = nowIso();
  await routinesRepo.updateRunStatus(db, runId, 'completed', { completedAt: at, updatedAt: at });
  await evaluateLifestyleAchievements(db);
  return true;
}

export async function listTodayRoutines(db: Db, localDate: string, weekdayIndex: number) {
  const rows = await routinesRepo.listRoutines(db);
  const out: Array<{
    routine: routinesRepo.LifestyleRoutineRow;
    steps: LifestyleRoutineStepRow[];
    run: Awaited<ReturnType<typeof routinesRepo.getRunForDate>>;
    doneStepIds: Set<string>;
  }> = [];
  for (const routine of rows.filter((r) => r.status === 'active')) {
    if (!isRoutineScheduledToday(routine.weekdaysMask, weekdayIndex)) continue;
    const steps = await routinesRepo.listSteps(db, routine.id);
    const run = await routinesRepo.getRunForDate(db, routine.id, localDate);
    const doneStepIds = run ? await routinesRepo.listStepStates(db, run.id) : new Set<string>();
    out.push({ routine, steps, run, doneStepIds });
  }
  return out;
}

export async function getRoutineStats(db: Db) {
  const completed = await routinesRepo.countCompletedRuns(db);
  const active = (await routinesRepo.listRoutines(db)).filter((r) => r.status === 'active').length;
  return { completed, active };
}