import type { Db } from '../../data/db/client';
import type { SqlRunner } from '../../data/db/sqlRunner';
import * as goalRepo from '../../data/db/repositories/goalRepo';
import * as profileRepo from '../../data/db/repositories/profileRepo';
import type { GoalDefinition, HabitCategoryId } from '../models/types';
import { alcoholLogicalDate } from '../rules/alcohol';
import type { BilanOpts } from './bilanAnalyticsService';

type Ctx = { timeZone: string | undefined; dayStartHour: number };

async function resolveCtx(db: SqlRunner, opts: BilanOpts = {}): Promise<Ctx> {
  const profile = await profileRepo.getProfile(db);
  const now = opts.now ?? new Date();
  const timeZone = opts.timeZone ?? profile?.timezone ?? undefined;
  const dayStartHour = opts.dayStartHour ?? profile?.dayStartHour ?? 4;
  void now;
  return { timeZone, dayStartHour };
}

function abstinenceTrackingDay(status: string, goal: GoalDefinition): boolean {
  if (status === 'unknown') return false;
  if (status === 'miss') return false;
  if (goal.templateId === 'alcohol_limit') {
    return status === 'success' && (goal.kind === 'abstinence' || goal.kind === 'boolean' || goal.kind === 'habit');
  }
  if (goal.templateId === 'vape_sessions') {
    if (goal.kind === 'limit' || goal.kind === 'quantity' || goal.kind === 'reduce') return false;
    return status === 'success';
  }
  if (goal.templateId === 'porn_abstinence') {
    return status === 'success';
  }
  if (goal.templateId === 'freq_regulation' || goal.categoryId === 'personnel') {
    return status === 'success';
  }
  return status === 'success' || status === 'partial';
}

function documentedTrackingDay(status: string): boolean {
  return status !== 'unknown';
}

async function goalsForCategory(db: SqlRunner, categoryId: HabitCategoryId): Promise<GoalDefinition[]> {
  const all = await goalRepo.listGoals(db, true);
  return all.filter((g) => g.status === 'active' && g.categoryId === categoryId);
}

async function datesFromTracking(
  db: SqlRunner,
  goals: GoalDefinition[],
  from: string,
  to: string,
  pick: (status: string, goal: GoalDefinition) => boolean,
): Promise<Set<string>> {
  const out = new Set<string>();
  for (const g of goals) {
    const events = await goalRepo.listTrackingInRange(db, g.id, from, to);
    for (const e of events) {
      if (pick(e.status, g)) out.add(e.localDate);
    }
  }
  return out;
}

async function logicalDatesFromVapeSessions(
  db: SqlRunner,
  from: string,
  to: string,
  ctx: Ctx,
  endReason?: 'voluntary' | 'vaped',
): Promise<Set<string>> {
  const filter = endReason ? `AND end_reason = '${endReason}'` : '';
  const rows = await db.getAllAsync<{ started_at: string; ended_at: string | null }>(
    `SELECT started_at, ended_at FROM vape_main_sessions
     WHERE status = 'closed' AND ended_at IS NOT NULL ${filter}`,
  );
  const out = new Set<string>();
  for (const r of rows) {
    const endD = alcoholLogicalDate(new Date(r.ended_at!), ctx.timeZone, ctx.dayStartHour);
    if (endD >= from && endD <= to) out.add(endD);
  }
  return out;
}

async function logicalDatesFromPornSessions(
  db: SqlRunner,
  from: string,
  to: string,
  ctx: Ctx,
  endReason?: 'voluntary' | 'relapsed',
): Promise<Set<string>> {
  const filter = endReason ? `AND end_reason = '${endReason}'` : '';
  const rows = await db.getAllAsync<{ started_at: string; ended_at: string | null }>(
    `SELECT started_at, ended_at FROM porn_main_sessions
     WHERE status = 'closed' AND ended_at IS NOT NULL ${filter}`,
  );
  const out = new Set<string>();
  for (const r of rows) {
    const endD = alcoholLogicalDate(new Date(r.ended_at!), ctx.timeZone, ctx.dayStartHour);
    if (endD >= from && endD <= to) out.add(endD);
  }
  return out;
}

async function legacySqlDocumentedDays(
  db: SqlRunner,
  categoryId: HabitCategoryId,
  from: string,
  to: string,
): Promise<Set<string>> {
  const out = new Set<string>();
  const addRows = async (sql: string, ...params: string[]) => {
    const rows = await db.getAllAsync<{ local_date: string }>(sql, ...params);
    for (const r of rows) {
      if (r.local_date >= from && r.local_date <= to) out.add(r.local_date);
    }
  };
  switch (categoryId) {
    case 'sport':
      await addRows(
        `SELECT DISTINCT local_date FROM sport_sessions WHERE status = 'active' AND local_date BETWEEN ? AND ?`,
        from,
        to,
      );
      break;
    case 'proches':
      await addRows(
        `SELECT DISTINCT local_date FROM proches_calls WHERE status = 'active' AND local_date BETWEEN ? AND ?`,
        from,
        to,
      );
      break;
    case 'divers':
      await addRows(
        `SELECT DISTINCT local_date FROM divers_completions WHERE status = 'active' AND local_date BETWEEN ? AND ?`,
        from,
        to,
      );
      break;
    case 'sans_ecran': {
      const rows = await db.getAllAsync<{ local_date: string }>(
        `SELECT DISTINCT substr(COALESCE(ended_utc, started_utc), 1, 10) AS local_date
         FROM challenge_sessions WHERE type = 'no_screen' AND state = 'completed' AND user_confirmed = 1
           AND substr(COALESCE(ended_utc, started_utc), 1, 10) BETWEEN ? AND ?`,
        from,
        to,
      );
      for (const r of rows) out.add(r.local_date);
      break;
    }
    case 'alcool':
      await addRows(
        `SELECT DISTINCT local_date FROM alcohol_zero_days WHERE local_date BETWEEN ? AND ?
         UNION SELECT DISTINCT local_date FROM alcohol_consumptions WHERE local_date BETWEEN ? AND ?`,
        from,
        to,
        from,
        to,
      );
      break;
    default:
      break;
  }
  return out;
}

/** Jour avec au moins une saisie tracker (≠ absence de donnée). */
export async function categoryDocumentedDaySet(
  db: Db,
  categoryId: HabitCategoryId,
  from: string,
  to: string,
  opts: BilanOpts = {},
): Promise<Set<string>> {
  const ctx = await resolveCtx(db, opts);
  const goals = await goalsForCategory(db, categoryId);
  const tracked = await datesFromTracking(db, goals, from, to, (status) => documentedTrackingDay(status));
  const legacy = await legacySqlDocumentedDays(db, categoryId, from, to);
  for (const d of legacy) tracked.add(d);
  if (categoryId === 'vape') {
    const sessions = await logicalDatesFromVapeSessions(db, from, to, ctx);
    for (const d of sessions) tracked.add(d);
    const active = await db.getAllAsync<{ started_at: string }>(
      `SELECT started_at FROM vape_main_sessions WHERE status = 'active'`,
    );
    for (const r of active) {
      const d = alcoholLogicalDate(new Date(r.started_at), ctx.timeZone, ctx.dayStartHour);
      if (d >= from && d <= to) tracked.add(d);
    }
  }
  if (categoryId === 'porn') {
    const sessions = await logicalDatesFromPornSessions(db, from, to, ctx);
    for (const d of sessions) tracked.add(d);
  }
  return tracked;
}

/** Jour avec abstinence confirmée (déclaration ou chrono clôturé volontairement) — pas une consommation seule. */
export async function categoryAbstinenceDaySet(
  db: Db,
  categoryId: HabitCategoryId,
  from: string,
  to: string,
  opts: BilanOpts = {},
): Promise<Set<string>> {
  if (categoryId !== 'vape' && categoryId !== 'porn' && categoryId !== 'alcool') {
    return categoryDocumentedDaySet(db, categoryId, from, to, opts);
  }
  const ctx = await resolveCtx(db, opts);
  const goals = await goalsForCategory(db, categoryId);
  const tracked = await datesFromTracking(db, goals, from, to, (status, goal) =>
    abstinenceTrackingDay(status, goal),
  );
  if (categoryId === 'alcool') {
    const rows = await db.getAllAsync<{ local_date: string }>(
      `SELECT DISTINCT local_date FROM alcohol_zero_days WHERE local_date BETWEEN ? AND ?`,
      from,
      to,
    );
    for (const r of rows) tracked.add(r.local_date);
  }
  if (categoryId === 'vape') {
    const voluntary = await logicalDatesFromVapeSessions(db, from, to, ctx, 'voluntary');
    for (const d of voluntary) tracked.add(d);
  }
  if (categoryId === 'porn') {
    const voluntary = await logicalDatesFromPornSessions(db, from, to, ctx, 'voluntary');
    for (const d of voluntary) tracked.add(d);
  }
  return tracked;
}

export async function countCategoryDocumentedDays(
  db: Db,
  categoryId: HabitCategoryId,
  from: string,
  to: string,
  opts: BilanOpts = {},
): Promise<number> {
  return (await categoryDocumentedDaySet(db, categoryId, from, to, opts)).size;
}

export async function unionAllDocumentedDaysBetween(
  db: Db,
  from: string,
  to: string,
  opts: BilanOpts = {},
): Promise<Set<string>> {
  const union = new Set<string>();
  const categories: HabitCategoryId[] = [
    'sport',
    'proches',
    'divers',
    'sans_ecran',
    'alcool',
    'vape',
    'porn',
  ];
  for (const cat of categories) {
    const set = await categoryDocumentedDaySet(db, cat, from, to, opts);
    for (const d of set) union.add(d);
  }
  const journal = await db.getAllAsync<{ local_date: string }>(
    `SELECT DISTINCT local_date FROM journal_entries WHERE local_date BETWEEN ? AND ?`,
    from,
    to,
  );
  for (const r of journal) union.add(r.local_date);
  const routines = await db.getAllAsync<{ local_date: string }>(
    `SELECT DISTINCT local_date FROM lifestyle_routine_runs WHERE status = 'completed' AND local_date BETWEEN ? AND ?`,
    from,
    to,
  );
  for (const r of routines) union.add(r.local_date);
  return union;
}