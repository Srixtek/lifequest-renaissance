import type { Db } from '../client';
import type { SqlRunner } from '../sqlRunner';

type Conn = Db | SqlRunner;

export type RoutineStatus = 'active' | 'paused' | 'archived';
export type RoutineRunStatus = 'in_progress' | 'completed' | 'interrupted';
export type RoutineStepType = 'confirm' | 'habit_link' | 'chrono' | 'personal_goal' | 'quantity';

export type LifestyleRoutineRow = {
  id: string;
  name: string;
  icon: string;
  color: string;
  description: string | null;
  weekdaysMask: number;
  hintTime: string | null;
  status: RoutineStatus;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
  archivedAt: string | null;
};

export type LifestyleRoutineStepRow = {
  id: string;
  routineId: string;
  sortOrder: number;
  stepType: RoutineStepType;
  title: string;
  payloadJson: string;
};

function mapRoutine(r: Record<string, unknown>): LifestyleRoutineRow {
  return {
    id: String(r.id),
    name: String(r.name),
    icon: String(r.icon ?? '☀️'),
    color: String(r.color ?? '#6B8F71'),
    description: r.description != null ? String(r.description) : null,
    weekdaysMask: Number(r.weekdays_mask ?? 127),
    hintTime: r.hint_time != null ? String(r.hint_time) : null,
    status: String(r.status) as RoutineStatus,
    sortOrder: Number(r.sort_order ?? 0),
    createdAt: String(r.created_at),
    updatedAt: String(r.updated_at),
    archivedAt: r.archived_at != null ? String(r.archived_at) : null,
  };
}

function mapStep(r: Record<string, unknown>): LifestyleRoutineStepRow {
  return {
    id: String(r.id),
    routineId: String(r.routine_id),
    sortOrder: Number(r.sort_order ?? 0),
    stepType: String(r.step_type) as RoutineStepType,
    title: String(r.title),
    payloadJson: String(r.payload_json ?? '{}'),
  };
}

export async function listRoutines(db: Conn, includeArchived = false): Promise<LifestyleRoutineRow[]> {
  const rows = await db.getAllAsync<Record<string, unknown>>(
    includeArchived
      ? `SELECT * FROM lifestyle_routines ORDER BY sort_order ASC, created_at ASC`
      : `SELECT * FROM lifestyle_routines WHERE status != 'archived' ORDER BY sort_order ASC, created_at ASC`,
  );
  return rows.map(mapRoutine);
}

export async function getRoutine(db: Conn, id: string): Promise<LifestyleRoutineRow | null> {
  const r = await db.getFirstAsync<Record<string, unknown>>(`SELECT * FROM lifestyle_routines WHERE id = ?`, id);
  return r ? mapRoutine(r) : null;
}

export async function insertRoutine(db: Conn, row: LifestyleRoutineRow): Promise<void> {
  await db.runAsync(
    `INSERT INTO lifestyle_routines
     (id, name, icon, color, description, weekdays_mask, hint_time, status, sort_order, created_at, updated_at, archived_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    row.id,
    row.name,
    row.icon,
    row.color,
    row.description,
    row.weekdaysMask,
    row.hintTime,
    row.status,
    row.sortOrder,
    row.createdAt,
    row.updatedAt,
    row.archivedAt,
  );
}

export async function updateRoutine(db: Conn, row: LifestyleRoutineRow): Promise<void> {
  await db.runAsync(
    `UPDATE lifestyle_routines SET name=?, icon=?, color=?, description=?, weekdays_mask=?, hint_time=?,
     status=?, sort_order=?, updated_at=?, archived_at=? WHERE id=?`,
    row.name,
    row.icon,
    row.color,
    row.description,
    row.weekdaysMask,
    row.hintTime,
    row.status,
    row.sortOrder,
    row.updatedAt,
    row.archivedAt,
    row.id,
  );
}

export async function listSteps(db: Conn, routineId: string): Promise<LifestyleRoutineStepRow[]> {
  const rows = await db.getAllAsync<Record<string, unknown>>(
    `SELECT * FROM lifestyle_routine_steps WHERE routine_id = ? ORDER BY sort_order ASC`,
    routineId,
  );
  return rows.map(mapStep);
}

export async function replaceSteps(db: Conn, routineId: string, steps: LifestyleRoutineStepRow[]): Promise<void> {
  await db.runAsync(`DELETE FROM lifestyle_routine_steps WHERE routine_id = ?`, routineId);
  for (const s of steps) {
    await db.runAsync(
      `INSERT INTO lifestyle_routine_steps (id, routine_id, sort_order, step_type, title, payload_json)
       VALUES (?, ?, ?, ?, ?, ?)`,
      s.id,
      routineId,
      s.sortOrder,
      s.stepType,
      s.title,
      s.payloadJson,
    );
  }
}

export async function getRunById(db: Conn, runId: string) {
  const r = await db.getFirstAsync<Record<string, unknown>>(`SELECT * FROM lifestyle_routine_runs WHERE id = ?`, runId);
  if (!r) return null;
  return {
    id: String(r.id),
    routineId: String(r.routine_id),
    localDate: String(r.local_date),
    status: String(r.status) as RoutineRunStatus,
    startedAt: r.started_at != null ? String(r.started_at) : null,
    completedAt: r.completed_at != null ? String(r.completed_at) : null,
    createdAt: String(r.created_at),
    updatedAt: String(r.updated_at),
  };
}

export async function getRunForDate(db: Conn, routineId: string, localDate: string) {
  const r = await db.getFirstAsync<Record<string, unknown>>(
    `SELECT * FROM lifestyle_routine_runs WHERE routine_id = ? AND local_date = ?`,
    routineId,
    localDate,
  );
  if (!r) return null;
  return {
    id: String(r.id),
    routineId: String(r.routine_id),
    localDate: String(r.local_date),
    status: String(r.status) as RoutineRunStatus,
    startedAt: r.started_at != null ? String(r.started_at) : null,
    completedAt: r.completed_at != null ? String(r.completed_at) : null,
    createdAt: String(r.created_at),
    updatedAt: String(r.updated_at),
  };
}

export async function insertRun(
  db: Conn,
  row: {
    id: string;
    routineId: string;
    localDate: string;
    status: RoutineRunStatus;
    startedAt: string | null;
    completedAt: string | null;
    createdAt: string;
    updatedAt: string;
  },
): Promise<void> {
  await db.runAsync(
    `INSERT INTO lifestyle_routine_runs (id, routine_id, local_date, status, started_at, completed_at, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    row.id,
    row.routineId,
    row.localDate,
    row.status,
    row.startedAt,
    row.completedAt,
    row.createdAt,
    row.updatedAt,
  );
}

export async function updateRunStatus(
  db: Conn,
  runId: string,
  status: RoutineRunStatus,
  patch: { startedAt?: string | null; completedAt?: string | null; updatedAt: string },
): Promise<void> {
  await db.runAsync(
    `UPDATE lifestyle_routine_runs SET status=?, started_at=COALESCE(?, started_at), completed_at=?, updated_at=? WHERE id=?`,
    status,
    patch.startedAt ?? null,
    patch.completedAt ?? null,
    patch.updatedAt,
    runId,
  );
}

export async function markStepDone(db: Conn, runId: string, stepId: string, completedAt: string): Promise<void> {
  await db.runAsync(
    `INSERT OR REPLACE INTO lifestyle_routine_step_states (run_id, step_id, completed_at) VALUES (?, ?, ?)`,
    runId,
    stepId,
    completedAt,
  );
}

export async function listStepStates(db: Conn, runId: string): Promise<Set<string>> {
  const rows = await db.getAllAsync<{ step_id: string }>(
    `SELECT step_id FROM lifestyle_routine_step_states WHERE run_id = ?`,
    runId,
  );
  return new Set(rows.map((r) => r.step_id));
}

export async function countCompletedRuns(db: Conn): Promise<number> {
  const r = await db.getFirstAsync<{ c: number }>(
    `SELECT COUNT(*) AS c FROM lifestyle_routine_runs WHERE status = 'completed'`,
  );
  return Number(r?.c ?? 0);
}