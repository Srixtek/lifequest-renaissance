import type { Db } from '../../data/db/client';
import type { SqlRunner } from '../../data/db/sqlRunner';
import * as goalRepo from '../../data/db/repositories/goalRepo';
import * as prochesRepo from '../../data/db/repositories/prochesRepo';
import * as sportRepo from '../../data/db/repositories/sportRepo';
import * as alcoholRepo from '../../data/db/repositories/alcoholRepo';
import * as profileRepo from '../../data/db/repositories/profileRepo';
import type { GoalDefinition, TrackingStatus } from '../models/types';
import { alcoholLogicalDate } from '../rules/alcohol';
import { mgToDrinks } from '../rules/alcohol';
import {
  HABIT_PROJ_PREFIX,
  habitProjectionNote,
  isHabitProjectionNote,
  type HabitProjectionSource,
} from '../rules/habitProjection';
import { matchHabitGoalToActivity } from '../rules/sport';
import { usesNumericLog } from '../rules/trackingStatus';
import { confirmGoalDay, logGoalNumeric } from './trackingService';

export interface ProjectionCtx {
  timeZone: string | undefined;
  dayStartHour: number;
}

async function resolveProjectionCtx(
  db: SqlRunner,
  overrides?: Partial<ProjectionCtx>,
): Promise<ProjectionCtx> {
  if (overrides?.timeZone !== undefined && overrides?.dayStartHour !== undefined) {
    return { timeZone: overrides.timeZone, dayStartHour: overrides.dayStartHour };
  }
  const profile = await profileRepo.getProfile(db);
  return {
    timeZone: overrides?.timeZone ?? profile?.timezone ?? undefined,
    dayStartHour: overrides?.dayStartHour ?? profile?.dayStartHour ?? 4,
  };
}

async function activeGoals(db: SqlRunner): Promise<GoalDefinition[]> {
  return (await goalRepo.listGoals(db)).filter((g) => g.status === 'active');
}

type ProjectionPayload = { status: TrackingStatus; value: number | null };

async function applyProjection(
  db: Db,
  goal: GoalDefinition,
  localDate: string,
  payload: ProjectionPayload | 'clear',
  source: HabitProjectionSource,
): Promise<void> {
  const prior = await goalRepo.getTracking(db, goal.id, localDate);
  const note = habitProjectionNote(source);
  const version = await goalRepo.getVersionForDate(db, goal.id, localDate);
  if (!version) {
    if (payload === 'clear' && prior && isHabitProjectionNote(prior.note)) {
      await confirmGoalDay(db, goal.id, localDate, 'unknown', null, null);
    }
    return;
  }

  if (payload === 'clear') {
    if (!prior || !isHabitProjectionNote(prior.note)) return;
    await confirmGoalDay(db, goal.id, localDate, 'unknown', null, null);
    return;
  }

  /** V1-06D-R : une déclaration manuelle (hors projection) n'est jamais écrasée silencieusement par le journal. */
  if (prior && !isHabitProjectionNote(prior.note) && prior.status !== 'unknown') {
    return;
  }

  if (
    prior &&
    isHabitProjectionNote(prior.note) &&
    prior.status === payload.status &&
    prior.value === payload.value
  ) {
    return;
  }

  if (payload.value != null && goal.kind !== 'habit' && goal.kind !== 'abstinence') {
    await logGoalNumeric(db, goal.id, localDate, payload.value, note);
    return;
  }
  await confirmGoalDay(db, goal.id, localDate, payload.status, payload.value, note);
}

function isProchesCallCountGoal(goal: GoalDefinition): boolean {
  if (goal.categoryId !== 'proches' || goal.templateId != null) return false;
  if (!usesNumericLog(goal.kind)) return false;
  const u = (goal.unit ?? '').toLowerCase();
  if (u.includes('appel')) return true;
  const t = goal.title.toLowerCase();
  return t.includes('appel');
}

// ───────────────────────── Proches → call_family + compteur journalier ─────────────────────────

async function reconcileCallFamilyDay(
  db: Db,
  localDate: string,
  _ctx: ProjectionCtx,
): Promise<void> {
  const goals = await activeGoals(db);
  const goal = goals.find((g) => g.templateId === 'call_family');
  const calls = await prochesRepo.listCallsForDay(db, localDate, false);
  const callCount = calls.length;

  if (goal) {
    if (callCount > 0) {
      await applyProjection(db, goal, localDate, { status: 'success', value: null }, 'proches');
    } else {
      await applyProjection(db, goal, localDate, 'clear', 'proches');
    }
  }

  for (const g of goals) {
    if (!isProchesCallCountGoal(g)) continue;
    if (callCount > 0) {
      await applyProjection(db, g, localDate, { status: 'success', value: callCount }, 'proches');
    } else {
      await applyProjection(db, g, localDate, 'clear', 'proches');
    }
  }
}

export async function reconcileProchesDays(
  db: Db,
  localDates: string[],
  ctxOverrides?: Partial<ProjectionCtx>,
): Promise<void> {
  const ctx = await resolveProjectionCtx(db, ctxOverrides);
  const unique = [...new Set(localDates.filter(Boolean))];
  for (const d of unique) await reconcileCallFamilyDay(db, d, ctx);
}

// ───────────────────────── Sport → sport_minutes + custom ─────────────────────────

async function totalDurationMinutesOnDay(
  db: SqlRunner,
  localDate: string,
  activityId?: 'pushups' | 'walking' | 'running' | 'free',
): Promise<number> {
  const sessions = await sportRepo.listSessionsForDate(db, localDate, false);
  let sec = 0;
  for (const s of sessions) {
    if (activityId != null && s.activityId !== activityId) continue;
    if (s.durationSec != null && s.durationSec > 0) sec += s.durationSec;
  }
  if (sec <= 0) return 0;
  return Math.floor(sec / 60);
}

async function totalRepsForActivity(
  db: SqlRunner,
  localDate: string,
  activityId: 'pushups' | 'walking' | 'running' | 'free',
): Promise<number> {
  const sessions = await sportRepo.listSessionsForDate(db, localDate, false);
  let reps = 0;
  for (const s of sessions) {
    if (s.activityId === activityId && s.reps != null && s.reps > 0) reps += s.reps;
  }
  return reps;
}

/** Minutes issues d’un défi sport terminé avec durée explicitement confirmée (une fois par session). */
async function confirmedSportChallengeMinutesOnDay(
  db: SqlRunner,
  localDate: string,
  ctx: ProjectionCtx,
): Promise<number> {
  const rows = await db.getAllAsync<{
    user_confirmed_duration_sec: number | null;
    ended_utc: string | null;
    started_utc: string;
  }>(
    `SELECT cs.user_confirmed_duration_sec, cs.ended_utc, cs.started_utc
     FROM challenge_sessions cs
     WHERE cs.type = 'sport' AND cs.state = 'completed' AND cs.user_confirmed = 1
       AND cs.user_confirmed_duration_sec IS NOT NULL AND cs.user_confirmed_duration_sec > 0
       AND NOT EXISTS (
         SELECT 1 FROM sport_sessions ss
         WHERE ss.source_challenge_id = cs.id
       )`,
  );
  let sec = 0;
  for (const r of rows) {
    const anchor = r.ended_utc ?? r.started_utc;
    const d = alcoholLogicalDate(new Date(anchor), ctx.timeZone, ctx.dayStartHour);
    if (d === localDate) sec += Number(r.user_confirmed_duration_sec);
  }
  if (sec <= 0) return 0;
  return Math.floor(sec / 60);
}

/** Défis sans écran respectés (terminés, non interrompus) — comptage unique par session. */
async function respectedScreenChallengeMinutesOnDay(
  db: SqlRunner,
  localDate: string,
  ctx: ProjectionCtx,
): Promise<number> {
  const rows = await db.getAllAsync<{ duration_sec: number; ended_utc: string | null; started_utc: string }>(
    `SELECT duration_sec, ended_utc, started_utc
     FROM challenge_sessions
     WHERE type = 'no_screen' AND state = 'completed' AND user_confirmed = 1 AND duration_sec > 0`,
  );
  let sec = 0;
  for (const r of rows) {
    const anchor = r.ended_utc ?? r.started_utc;
    const d = alcoholLogicalDate(new Date(anchor), ctx.timeZone, ctx.dayStartHour);
    if (d === localDate) sec += Number(r.duration_sec);
  }
  if (sec <= 0) return 0;
  return Math.floor(sec / 60);
}

async function reconcileScreenFreeDay(db: Db, localDate: string, ctx: ProjectionCtx): Promise<void> {
  const goals = await activeGoals(db);
  const goal = goals.find((g) => g.templateId === 'screen_free');
  if (!goal) return;
  const minutes = await respectedScreenChallengeMinutesOnDay(db, localDate, ctx);
  if (minutes > 0) {
    await applyProjection(db, goal, localDate, { status: 'success', value: minutes }, 'screen');
  } else {
    await applyProjection(db, goal, localDate, 'clear', 'screen');
  }
}

export async function reconcileScreenFreeDays(
  db: Db,
  localDates: string[],
  ctxOverrides?: Partial<ProjectionCtx>,
): Promise<void> {
  const ctx = await resolveProjectionCtx(db, ctxOverrides);
  const unique = [...new Set(localDates.filter(Boolean))];
  for (const d of unique) await reconcileScreenFreeDay(db, d, ctx);
}

async function reconcileSportMinutesDay(db: Db, localDate: string, ctx: ProjectionCtx): Promise<void> {
  const goals = await activeGoals(db);
  const templateGoal = goals.find((g) => g.templateId === 'sport_minutes');
  const journalMin = await totalDurationMinutesOnDay(db, localDate);
  const challengeMin = await confirmedSportChallengeMinutesOnDay(db, localDate, ctx);
  const minutes = journalMin + challengeMin;

  if (templateGoal) {
    if (minutes > 0) {
      await applyProjection(db, templateGoal, localDate, { status: 'success', value: minutes }, 'sport');
    } else {
      await applyProjection(db, templateGoal, localDate, 'clear', 'sport');
    }
  }

  for (const g of goals) {
    if (g.templateId != null || g.categoryId !== 'sport') continue;
    const ver = await goalRepo.getVersionForDate(db, g.id, localDate);
    const match = matchHabitGoalToActivity({
      title: g.title,
      unit: g.unit,
      target: ver?.targetValue ?? null,
    });
    if (!match) continue;
    if (match.metric === 'reps') {
      const reps = await totalRepsForActivity(db, localDate, match.activityId);
      if (reps > 0) {
        await applyProjection(db, g, localDate, { status: 'success', value: reps }, 'sport');
      } else {
        await applyProjection(db, g, localDate, 'clear', 'sport');
      }
    } else if (match.metric === 'duration_sec' && match.activityId !== 'pushups') {
      const min = await totalDurationMinutesOnDay(db, localDate, match.activityId);
      if (min > 0) {
        await applyProjection(db, g, localDate, { status: 'success', value: min }, 'sport');
      } else {
        await applyProjection(db, g, localDate, 'clear', 'sport');
      }
    }
  }
}

export async function reconcileSportDays(
  db: Db,
  localDates: string[],
  ctxOverrides?: Partial<ProjectionCtx>,
): Promise<void> {
  const ctx = await resolveProjectionCtx(db, ctxOverrides);
  const unique = [...new Set(localDates.filter(Boolean))];
  for (const d of unique) await reconcileSportMinutesDay(db, d, ctx);
}

// ───────────────────────── Vape → vape_sessions ─────────────────────────

async function countVapeSessionsOnDay(db: SqlRunner, localDate: string, ctx: ProjectionCtx): Promise<number> {
  const rows = await db.getAllAsync<{ ended_at: string }>(
    `SELECT ended_at FROM vape_main_sessions WHERE status = 'closed' AND end_reason = 'vaped' AND ended_at IS NOT NULL`,
  );
  let n = 0;
  for (const r of rows) {
    const d = alcoholLogicalDate(new Date(r.ended_at), ctx.timeZone, ctx.dayStartHour);
    if (d === localDate) n += 1;
  }
  return n;
}

async function reconcileVapeDay(db: Db, localDate: string, ctx: ProjectionCtx): Promise<void> {
  const goals = await activeGoals(db);
  const goal = goals.find((g) => g.templateId === 'vape_sessions');
  if (!goal) return;

  const count = await countVapeSessionsOnDay(db, localDate, ctx);
  if (count === 0) {
    await applyProjection(db, goal, localDate, 'clear', 'vape');
    return;
  }

  if (goal.kind === 'abstinence') {
    await applyProjection(db, goal, localDate, { status: 'miss', value: 1 }, 'vape');
    return;
  }

  if (usesNumericLog(goal.kind)) {
    await applyProjection(db, goal, localDate, { status: 'success', value: count }, 'vape');
  }
}

export async function reconcileVapeDays(
  db: Db,
  localDates: string[],
  ctxOverrides?: Partial<ProjectionCtx>,
): Promise<void> {
  const ctx = await resolveProjectionCtx(db, ctxOverrides);
  const unique = [...new Set(localDates.filter(Boolean))];
  for (const d of unique) await reconcileVapeDay(db, d, ctx);
}

// ───────────────────────── Pornographie → porn_abstinence ─────────────────────────

async function countPornRelapsesOnDay(db: SqlRunner, localDate: string, ctx: ProjectionCtx): Promise<number> {
  const rows = await db.getAllAsync<{ ended_at: string }>(
    `SELECT ended_at FROM porn_main_sessions WHERE status = 'closed' AND end_reason = 'relapsed' AND ended_at IS NOT NULL`,
  );
  let n = 0;
  for (const r of rows) {
    const d = alcoholLogicalDate(new Date(r.ended_at), ctx.timeZone, ctx.dayStartHour);
    if (d === localDate) n += 1;
  }
  return n;
}

async function reconcilePornDay(db: Db, localDate: string, ctx: ProjectionCtx): Promise<void> {
  const goals = await activeGoals(db);
  const goal = goals.find((g) => g.templateId === 'porn_abstinence');
  if (!goal) return;

  const relapses = await countPornRelapsesOnDay(db, localDate, ctx);
  if (relapses === 0) {
    await applyProjection(db, goal, localDate, 'clear', 'porn');
    return;
  }

  if (goal.kind === 'abstinence') {
    await applyProjection(db, goal, localDate, { status: 'miss', value: relapses }, 'porn');
  }
}

export async function reconcilePornDays(
  db: Db,
  localDates: string[],
  ctxOverrides?: Partial<ProjectionCtx>,
): Promise<void> {
  const ctx = await resolveProjectionCtx(db, ctxOverrides);
  const unique = [...new Set(localDates.filter(Boolean))];
  for (const d of unique) await reconcilePornDay(db, d, ctx);
}

// ───────────────────────── Alcool → alcohol_limit ─────────────────────────

async function reconcileAlcoholDay(db: Db, localDate: string): Promise<void> {
  const goals = await activeGoals(db);
  const goal = goals.find((g) => g.templateId === 'alcohol_limit');
  if (!goal) return;

  const consumptions = await alcoholRepo.listConsumptionsForDate(db, localDate, false);
  const zeroDay = await alcoholRepo.hasActiveZeroDay(db, localDate);

  if (consumptions.length > 0) {
    let totalMg = 0;
    for (const c of consumptions) totalMg += c.alcoholMg;
    const drinks = mgToDrinks(totalMg);
    if (goal.kind === 'abstinence') {
      await applyProjection(db, goal, localDate, { status: 'miss', value: Math.max(1, Math.ceil(drinks)) }, 'alcohol');
    } else {
      await applyProjection(db, goal, localDate, { status: 'success', value: drinks }, 'alcohol');
    }
    return;
  }

  if (zeroDay) {
    if (goal.kind === 'abstinence') {
      await applyProjection(db, goal, localDate, { status: 'success', value: 0 }, 'alcohol');
      return;
    }
    if (goal.kind === 'limit' || goal.kind === 'reduce') {
      await applyProjection(db, goal, localDate, { status: 'success', value: 0 }, 'alcohol');
      return;
    }
  }

  await applyProjection(db, goal, localDate, 'clear', 'alcohol');
}

export async function reconcileAlcoholDays(db: Db, localDates: string[]): Promise<void> {
  const unique = [...new Set(localDates.filter(Boolean))];
  for (const d of unique) await reconcileAlcoholDay(db, d);
}

/** Idempotent : re-passe toutes les dates fournies (tests, réouverture app). */
export async function reconcileHabitProjectionsForDates(
  db: Db,
  localDates: string[],
  ctxOverrides?: Partial<ProjectionCtx>,
): Promise<void> {
  const unique = [...new Set(localDates.filter(Boolean))];
  await reconcileProchesDays(db, unique, ctxOverrides);
  await reconcileSportDays(db, unique, ctxOverrides);
  await reconcileScreenFreeDays(db, unique, ctxOverrides);
  await reconcileVapeDays(db, unique, ctxOverrides);
  await reconcilePornDays(db, unique, ctxOverrides);
  await reconcileAlcoholDays(db, unique);
}

/** Dates ayant au moins une ligne tracker active (rejoue les projections après crash ou import). */
export async function collectTrackerProjectionDates(
  db: SqlRunner,
  ctx: ProjectionCtx,
): Promise<string[]> {
  const set = new Set<string>();
  const addDistinct = async (sql: string) => {
    const rows = await db.getAllAsync<{ local_date: string }>(sql);
    for (const r of rows) {
      if (r.local_date) set.add(String(r.local_date));
    }
  };
  await addDistinct(`SELECT DISTINCT local_date FROM proches_calls WHERE status = 'active'`);
  await addDistinct(`SELECT DISTINCT local_date FROM sport_sessions WHERE status = 'active'`);
  await addDistinct(`SELECT DISTINCT local_date FROM alcohol_consumptions WHERE status = 'active'`);
  await addDistinct(`SELECT DISTINCT local_date FROM alcohol_zero_days WHERE revoked_at IS NULL`);
  await addDistinct(
    `SELECT DISTINCT local_date FROM tracking_events WHERE note LIKE '${HABIT_PROJ_PREFIX}%'`,
  );
  const vapeEnds = await db.getAllAsync<{ ended_at: string }>(
    `SELECT ended_at FROM vape_main_sessions WHERE status = 'closed' AND end_reason = 'vaped' AND ended_at IS NOT NULL`,
  );
  for (const r of vapeEnds) {
    set.add(alcoholLogicalDate(new Date(r.ended_at), ctx.timeZone, ctx.dayStartHour));
  }
  const pornEnds = await db.getAllAsync<{ ended_at: string }>(
    `SELECT ended_at FROM porn_main_sessions WHERE status = 'closed' AND end_reason = 'relapsed' AND ended_at IS NOT NULL`,
  );
  for (const r of pornEnds) {
    set.add(alcoholLogicalDate(new Date(r.ended_at), ctx.timeZone, ctx.dayStartHour));
  }
  const challenges = await db.getAllAsync<{ ended_utc: string | null; started_utc: string }>(
    `SELECT ended_utc, started_utc FROM challenge_sessions WHERE ended_utc IS NOT NULL`,
  );
  for (const r of challenges) {
    set.add(alcoholLogicalDate(new Date(r.ended_utc ?? r.started_utc), ctx.timeZone, ctx.dayStartHour));
  }
  return [...set].sort();
}

/** Rejoue toutes les projections depuis les journaux (bootstrap, restauration sauvegarde). */
export async function reconcileAllHabitProjectionsFromTrackers(
  db: Db,
  ctxOverrides?: Partial<ProjectionCtx>,
): Promise<void> {
  const ctx = await resolveProjectionCtx(db, ctxOverrides);
  const dates = await collectTrackerProjectionDates(db, ctx);
  if (!dates.length) return;
  await reconcileHabitProjectionsForDates(db, dates, ctxOverrides);
}