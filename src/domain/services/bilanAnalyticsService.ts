import type { Db } from '../../data/db/client';
import * as goalRepo from '../../data/db/repositories/goalRepo';
import * as vapeMainRepo from '../../data/db/repositories/vapeMainRepo';
import * as challengeSessionRepo from '../../data/db/repositories/challengeSessionRepo';
import { categoryForGoal, HABIT_CATEGORY_BY_ID } from '../../data/content/habitCategories';
import type { GoalDefinition, HabitCategoryId, TrackingStatus } from '../models/types';
import { addDays, rangeDates } from '../rules/dates';
import { datesInMonth, formatYearMonth, parseYearMonth } from '../rules/bilanCalendar';
import { getAlcoholDashboard, listDayEntries } from './alcoholTrackerService';
import { getSportDashboard, listDaySessions } from './sportTrackerService';
import { getProchesDashboard, listDayCalls } from './prochesTrackerService';
import * as diversRepo from '../../data/db/repositories/diversRepo';
import { alcoholLogicalDate, formatDrinks, formatGrams } from '../rules/alcohol';
import * as profileRepo from '../../data/db/repositories/profileRepo';
import * as prochesRepo from '../../data/db/repositories/prochesRepo';
import { formatReps } from '../rules/sport';
import { DIVERS_ACTIVITY_BY_ID } from '../../data/content/diversActivities';
import { chartBuckets, chunk, bucketLabel, bilanChartUnitLabel, type BilanChartUnit } from '../rules/bilanChartUnits';

export type { BilanChartUnit } from '../rules/bilanChartUnits';
export { chartBuckets, chunk, bucketLabel, bilanChartUnitLabel };

export type BilanDayVisual = 'future' | 'unknown' | 'success' | 'partial' | 'fail' | 'paused' | 'neutral' | 'observation';

export type BilanPeriod = '7d' | '30d' | '90d' | '365d' | 'month' | 'all';

export interface BilanMonthDay {
  localDate: string;
  visual: BilanDayVisual;
}

export interface BilanKpiLine {
  label: string;
  value: string;
}

export interface BilanDayAction {
  categoryId: HabitCategoryId | 'porn';
  symbol: string;
  title: string;
  detail: string;
  occurredAt?: string;
}

export interface ChartBucket {
  label: string;
  startDate: string;
  endDate: string;
  value: number | null;
  statusMix?: TrackingStatus;
  unit?: BilanChartUnit;
}

export interface BilanOpts {
  now?: Date;
  timeZone?: string;
  dayStartHour?: number;
}

async function resolveOpts(db: Db, opts: BilanOpts = {}) {
  const profile = await profileRepo.getProfile(db);
  const now = opts.now ?? new Date();
  return {
    now,
    timeZone: opts.timeZone ?? profile?.timezone ?? undefined,
    dayStartHour: opts.dayStartHour ?? profile?.dayStartHour ?? 4,
    today: alcoholLogicalDate(now, opts.timeZone ?? profile?.timezone, opts.dayStartHour ?? profile?.dayStartHour ?? 4),
  };
}

function visualRank(v: BilanDayVisual): number {
  const map: Record<BilanDayVisual, number> = {
    fail: 6,
    partial: 5,
    paused: 4,
    success: 3,
    observation: 2,
    unknown: 1,
    neutral: 0,
    future: -1,
  };
  return map[v];
}

function mergeVisual(current: BilanDayVisual, status: TrackingStatus | 'neutral', followWithoutXp: boolean): BilanDayVisual {
  let candidate: BilanDayVisual;
  if (status === 'paused') candidate = 'paused';
  else if (followWithoutXp) candidate = status === 'unknown' ? 'unknown' : 'observation';
  else if (status === 'miss') candidate = 'fail';
  else if (status === 'partial') candidate = 'partial';
  else if (status === 'success') candidate = 'success';
  else candidate = 'unknown';
  return visualRank(current) >= visualRank(candidate) ? current : candidate;
}

function activeGoalsInCategory(goals: GoalDefinition[], categoryId: HabitCategoryId | null): GoalDefinition[] {
  const active = goals.filter((g) => g.status === 'active' || g.status === 'paused');
  if (categoryId == null) return active;
  return active.filter((g) => categoryForGoal(g) === categoryId);
}

export async function getMonthDayVisuals(
  db: Db,
  year: number,
  month: number,
  categoryId: HabitCategoryId | null,
  opts: BilanOpts = {},
): Promise<BilanMonthDay[]> {
  const ctx = await resolveOpts(db, opts);
  const goals = await goalRepo.listGoals(db, true);
  const scoped = activeGoalsInCategory(goals, categoryId);
  const days = datesInMonth(year, month);
  const byGoal = new Map<string, Map<string, { status: TrackingStatus; followWithoutXp: boolean }>>();
  const goalStarts = new Map<string, string>();
  for (const g of scoped) {
    const from = days[0];
    const to = days[days.length - 1];
    const events = await goalRepo.listTrackingInRange(db, g.id, from, to);
    byGoal.set(
      g.id,
      new Map(events.map((e) => [e.localDate, { status: e.status, followWithoutXp: g.followWithoutXp }])),
    );
    const firstVer = await db.getFirstAsync<{ effective_from: string }>(
      `SELECT MIN(effective_from) AS effective_from FROM goal_versions WHERE goal_id = ?`,
      g.id,
    );
    if (firstVer?.effective_from) goalStarts.set(g.id, firstVer.effective_from);
  }

  return days.map((localDate) => {
    if (localDate > ctx.today) return { localDate, visual: 'future' as const };
    if (scoped.length === 0) return { localDate, visual: 'neutral' as const };
    let visual: BilanDayVisual = 'unknown';
    let anyKnown = false;
    let anyInScope = false;
    for (const g of scoped) {
      const start = goalStarts.get(g.id);
      if (start && localDate < start) continue;
      anyInScope = true;
      if (g.status === 'paused' && localDate >= ctx.today) {
        visual = mergeVisual(visual, 'paused', g.followWithoutXp);
        continue;
      }
      const hit = byGoal.get(g.id)?.get(localDate);
      if (!hit || hit.status === 'unknown') {
        visual = mergeVisual(visual, 'unknown', g.followWithoutXp);
        continue;
      }
      anyKnown = true;
      visual = mergeVisual(visual, hit.status, g.followWithoutXp);
    }
    if (!anyInScope) return { localDate, visual: 'neutral' as const };
    if (!anyKnown && visual === 'unknown') return { localDate, visual: 'unknown' };
    return { localDate, visual };
  });
}

/** Mois civil : ancre sur le mois affiché au calendrier, pas sur le jour sélectionné. */
export function bilanPeriodAnchor(
  period: BilanPeriod,
  monthYear: number,
  month: number,
  selectedDate: string,
): string {
  if (period === 'month') return formatYearMonth(monthYear, month) + '-01';
  return selectedDate;
}

export function periodRange(period: BilanPeriod, anchorDate: string, today: string): string[] {
  const end = period === 'month' ? anchorDate : today;
  if (period === '7d') return rangeDates(end, 7);
  if (period === '30d') return rangeDates(end, 30);
  if (period === '90d') return rangeDates(end, 90);
  if (period === '365d') return rangeDates(end, 365);
  if (period === 'all') return rangeDates(end, 3650);
  const { year, month } = parseYearMonth(anchorDate);
  return datesInMonth(year, month);
}


export async function bucketedMeasureSeries(
  db: Db,
  goalId: string,
  period: BilanPeriod,
  anchorDate: string,
  opts: BilanOpts = {},
): Promise<ChartBucket[]> {
  const ctx = await resolveOpts(db, opts);
  const dates = periodRange(period, anchorDate, ctx.today);
  const events = await goalRepo.listTrackingInRange(db, goalId, dates[0], dates[dates.length - 1]);
  const byDate = new Map(events.map((e) => [e.localDate, e]));
  const { groups } = chartBuckets(dates);
  return groups.map((grp) => {
    let sum = 0;
    let count = 0;
    for (const d of grp) {
      const e = byDate.get(d);
      if (e?.value != null) {
        sum += e.value;
        count += 1;
      }
    }
    return {
      label: grp.length === 1 ? grp[0].slice(5) : `${grp[0].slice(5)}→${grp[grp.length - 1].slice(5)}`,
      startDate: grp[0],
      endDate: grp[grp.length - 1],
      value: count > 0 ? sum : null,
    };
  });
}

export async function getCategoryKpis(
  db: Db,
  categoryId: HabitCategoryId,
  period: BilanPeriod,
  anchorDate: string,
  opts: BilanOpts = {},
): Promise<BilanKpiLine[]> {
  const ctx = await resolveOpts(db, opts);
  const range = periodRange(period, anchorDate, ctx.today);
  const from = range[0];
  const to = range[range.length - 1];

  switch (categoryId) {
    case 'alcool': {
      const dash = await getAlcoholDashboard(db, { now: ctx.now, timeZone: ctx.timeZone, dayStartHour: ctx.dayStartHour });
      const periodMg = await sumAlcoholBetween(db, from, to);
      const dayCounts = await getAlcoholPeriodDayCounts(db, from, to, opts);
      return [
        { label: 'Alcool pur (période)', value: formatGrams(periodMg) },
        { label: 'Verres standard (10 g)', value: formatDrinks(periodMg) },
        { label: 'Jours avec consommation', value: String(dayCounts.consumptionDays) },
        { label: 'Jours zéro déclarés', value: String(dayCounts.zeroDeclaredDays) },
        { label: 'Jours non renseignés', value: String(dayCounts.unknownDays) },
        { label: 'Couverture déclarations', value: `${dayCounts.documentedDays}/${dayCounts.eligibleDays}` },
        { label: 'Aujourd\'hui', value: formatGrams(dash.todayMg) },
      ];
    }
    case 'vape': {
      const record = await vapeMainRepo.bestClosedDurationSec(db, null);
      const goal = await goalRepo.findActiveByTemplateId(db, 'vape_sessions');
      if (goal?.kind === 'abstinence') {
        const cravings = await countVapeCravingSuccesses(db, from, to);
        return [
          { label: 'Record validé', value: record > 0 ? formatDuration(record) : '—' },
          { label: 'Envies repoussées', value: String(cravings) },
        ];
      }
      const closed = await countVapeSessions(db, from, to);
      return [
        { label: 'Record validé', value: record > 0 ? formatDuration(record) : '—' },
        { label: 'Sessions closes', value: String(closed) },
      ];
    }
    case 'sport': {
      const dash = await getSportDashboard(db, { now: ctx.now, timeZone: ctx.timeZone, dayStartHour: ctx.dayStartHour });
      const weekMin = dash.activities.reduce((s, a) => s + (a.week.totalDurationSec ?? 0), 0);
      const pushups = dash.activities.find((a) => a.activity.id === 'pushups');
      const walking = dash.activities.find((a) => a.activity.id === 'walking');
      const todayWalk = walking?.today.totalDistanceM ?? 0;
      const weekWalk = walking?.week.totalDistanceM ?? 0;
      const monthWalk = await sumWalkDistanceMDeduped(db, `${ctx.today.slice(0, 7)}-01`, ctx.today);
      const periodWalk = await sumWalkDistanceMDeduped(db, from, to);
      const recordWalk = await bestWalkDistanceM(db);
      return [
        { label: 'Marche aujourd\'hui', value: formatKm(todayWalk) },
        { label: 'Marche semaine', value: formatKm(weekWalk) },
        { label: 'Marche mois', value: formatKm(monthWalk) },
        { label: 'Marche (période)', value: formatKm(periodWalk) },
        { label: 'Record marche (séance)', value: formatKm(recordWalk) },
        { label: 'Minutes (période)', value: String(await sumSportMinutes(db, from, to)) },
        { label: 'Pompes (période)', value: String(await sumSportReps(db, from, to, 'pushups')) },
        { label: 'Semaine en cours', value: `${Math.floor(weekMin / 60)} min` },
        { label: 'Record pompes', value: pushups?.records.reps ? String(pushups.records.reps.value) : '—' },
      ];
    }
    case 'proches': {
      const periodCalls = await prochesRepo.countActiveCallsBetween(db, from, to);
      const periodContacts = await prochesRepo.distinctContactsCalledBetween(db, from, to);
      const dash = await getProchesDashboard(db, { now: ctx.now, timeZone: ctx.timeZone, dayStartHour: ctx.dayStartHour });
      return [
        { label: 'Appels', value: String(periodCalls) },
        { label: 'Contacts distincts', value: String(periodContacts) },
        { label: 'Objectif hebdo', value: dash.weekTarget != null ? String(dash.weekTarget) : '—' },
      ];
    }
    case 'sans_ecran': {
      const best = await challengeSessionRepo.bestValidatedMinutes(db, 'no_screen');
      const periodCount = await db.getFirstAsync<{ c: number }>(
        `SELECT COUNT(*) AS c FROM challenge_sessions
         WHERE type = 'no_screen' AND state = 'completed' AND user_confirmed = 1
           AND substr(COALESCE(ended_utc, started_utc), 1, 10) BETWEEN ? AND ?`,
        from,
        to,
      );
      return [
        { label: 'Meilleure session', value: best != null ? `${best} min` : '—' },
        { label: 'Sessions validées', value: String(Number(periodCount?.c ?? 0)) },
      ];
    }
    case 'divers': {
      const count = await countDiversCompletions(db, from, to);
      return [{ label: 'Activités journal', value: String(count) }];
    }
    case 'personnel':
      return [{ label: 'Suivi', value: 'Observations neutres' }];
    default:
      return [];
  }
}

function formatDuration(sec: number): string {
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  if (h > 0) return `${h} h ${m} min`;
  return `${m} min`;
}

async function sumAlcoholBetween(db: Db, from: string, to: string): Promise<number> {
  const rows = await db.getAllAsync<{ mg: number }>(
    `SELECT COALESCE(SUM(alcohol_mg), 0) AS mg FROM alcohol_consumptions
     WHERE status = 'active' AND local_date BETWEEN ? AND ?`,
    from,
    to,
  );
  return Number(rows[0]?.mg ?? 0);
}

export type AlcoholPeriodDayCounts = {
  consumptionDays: number;
  zeroDeclaredDays: number;
  unknownDays: number;
  documentedDays: number;
  eligibleDays: number;
};

/** Jours consommation / zéro explicite / non renseigné — futurs exclus. */
export async function getAlcoholPeriodDayCounts(
  db: Db,
  from: string,
  to: string,
  opts: BilanOpts = {},
): Promise<AlcoholPeriodDayCounts> {
  const ctx = await resolveOpts(db, opts);
  const today = ctx.today;
  const dates: string[] = [];
  for (let d = from; d <= to && d <= today; d = addDays(d, 1)) dates.push(d);
  if (dates.length === 0) {
    return { consumptionDays: 0, zeroDeclaredDays: 0, unknownDays: 0, documentedDays: 0, eligibleDays: 0 };
  }
  const consRows = await db.getAllAsync<{ local_date: string; n: number }>(
    `SELECT local_date, COUNT(*) AS n FROM alcohol_consumptions
     WHERE status = 'active' AND local_date BETWEEN ? AND ? GROUP BY local_date`,
    from,
    to,
  );
  const zeroRows = await db.getAllAsync<{ local_date: string }>(
    `SELECT local_date FROM alcohol_zero_days WHERE revoked_at IS NULL AND local_date BETWEEN ? AND ?`,
    from,
    to,
  );
  const consSet = new Set(consRows.filter((r) => Number(r.n) > 0).map((r) => r.local_date));
  const zeroSet = new Set(zeroRows.map((r) => r.local_date));
  let consumptionDays = 0;
  let zeroDeclaredDays = 0;
  let unknownDays = 0;
  for (const d of dates) {
    if (consSet.has(d)) consumptionDays += 1;
    else if (zeroSet.has(d)) zeroDeclaredDays += 1;
    else unknownDays += 1;
  }
  return {
    consumptionDays,
    zeroDeclaredDays,
    unknownDays,
    documentedDays: consumptionDays + zeroDeclaredDays,
    eligibleDays: dates.length,
  };
}

export async function getAlcoholStateDistributionPercents(
  db: Db,
  from: string,
  to: string,
  opts: BilanOpts = {},
): Promise<Array<{ label: string; value: number }>> {
  const c = await getAlcoholPeriodDayCounts(db, from, to, opts);
  const total = c.eligibleDays || 1;
  return [
    { label: 'Consommation', value: Math.round((c.consumptionDays / total) * 100) },
    { label: 'Zéro déclaré', value: Math.round((c.zeroDeclaredDays / total) * 100) },
    { label: 'Non renseigné', value: Math.round((c.unknownDays / total) * 100) },
  ].filter((s) => s.value > 0);
}

async function countAlcoholZeroDays(db: Db, from: string, to: string): Promise<number> {
  const rows = await db.getAllAsync<{ c: number }>(
    `SELECT COUNT(*) AS c FROM alcohol_zero_days
     WHERE revoked_at IS NULL AND local_date BETWEEN ? AND ?`,
    from,
    to,
  );
  return Number(rows[0]?.c ?? 0);
}

/** Marche : somme distance_m sans double compte challenge→journal (même source_challenge_id). */
export async function sumWalkDistanceMDeduped(db: Db, from: string, to: string): Promise<number> {
  const r = await db.getFirstAsync<{ s: number }>(
    `SELECT COALESCE(SUM(distance_m), 0) AS s FROM sport_sessions ss
     WHERE ss.activity_id = 'walking' AND ss.status = 'active'
       AND ss.distance_m IS NOT NULL AND ss.distance_m > 0
       AND ss.local_date BETWEEN ? AND ?
       AND ss.id NOT IN (
         SELECT s2.id FROM sport_sessions s1
         JOIN sport_sessions s2 ON s1.source_challenge_id IS NOT NULL
           AND s1.source_challenge_id = s2.source_challenge_id AND s1.id < s2.id
       )`,
    from,
    to,
  );
  return Number(r?.s ?? 0);
}

export async function bestWalkDistanceM(db: Db): Promise<number> {
  const r = await db.getFirstAsync<{ m: number }>(
    `SELECT MAX(distance_m) AS m FROM sport_sessions
     WHERE activity_id = 'walking' AND status = 'active' AND distance_m IS NOT NULL AND distance_m > 0`,
  );
  return Number(r?.m ?? 0);
}

function formatKm(meters: number): string {
  if (meters <= 0) return '—';
  return `${(meters / 1000).toLocaleString('fr-FR', { maximumFractionDigits: 2 })} km`;
}

async function sumSportMinutes(db: Db, from: string, to: string): Promise<number> {
  const rows = await db.getAllAsync<{ sec: number }>(
    `SELECT COALESCE(SUM(duration_sec), 0) AS sec FROM sport_sessions
     WHERE status = 'active' AND local_date BETWEEN ? AND ?`,
    from,
    to,
  );
  return Math.floor(Number(rows[0]?.sec ?? 0) / 60);
}

async function sumSportReps(db: Db, from: string, to: string, activityId: string): Promise<number> {
  const rows = await db.getAllAsync<{ reps: number }>(
    `SELECT COALESCE(SUM(reps), 0) AS reps FROM sport_sessions
     WHERE status = 'active' AND activity_id = ? AND local_date BETWEEN ? AND ?`,
    activityId,
    from,
    to,
  );
  return Number(rows[0]?.reps ?? 0);
}

async function countVapeCravingSuccesses(db: Db, from: string, to: string): Promise<number> {
  const r = await db.getFirstAsync<{ c: number }>(
    `SELECT COUNT(*) AS c FROM adaptive_challenge_attempts WHERE outcome = 'success' AND substr(started_at, 1, 10) >= ? AND substr(started_at, 1, 10) <= ?`,
    from,
    to,
  );
  return Number(r?.c ?? 0);
}

async function countVapeSessions(db: Db, from: string, to: string): Promise<number> {
  const rows = await db.getAllAsync<{ c: number }>(
    `SELECT COUNT(*) AS c FROM vape_main_sessions
     WHERE status = 'closed' AND substr(started_at, 1, 10) BETWEEN ? AND ?`,
    from,
    to,
  );
  return Number(rows[0]?.c ?? 0);
}

async function countDiversCompletions(db: Db, from: string, to: string): Promise<number> {
  const rows = await db.getAllAsync<{ c: number }>(
    `SELECT COUNT(*) AS c FROM divers_completions
     WHERE status = 'active' AND local_date BETWEEN ? AND ?`,
    from,
    to,
  );
  return Number(rows[0]?.c ?? 0);
}

export async function getDayActions(
  db: Db,
  localDate: string,
  categoryId: HabitCategoryId | null,
  opts: BilanOpts = {},
): Promise<BilanDayAction[]> {
  const out: BilanDayAction[] = [];

  const push = (categoryId: HabitCategoryId, title: string, detail: string, occurredAt?: string) => {
    const meta = HABIT_CATEGORY_BY_ID[categoryId];
    out.push({ categoryId, symbol: meta.symbol, title, detail, occurredAt });
  };

  const include = (c: HabitCategoryId) => categoryId == null || categoryId === c;

  if (include('alcool')) {
    const drinks = await listDayEntries(db, localDate, false);
    for (const d of drinks) {
      push('alcool', d.name?.trim() || d.drinkType, formatGrams(d.alcoholMg), d.consumedAt);
    }
    const zero = await db.getFirstAsync<{ id: string }>(
      `SELECT id FROM alcohol_zero_days WHERE local_date = ? AND revoked_at IS NULL LIMIT 1`,
      localDate,
    );
    if (zero) push('alcool', 'Jour sans alcool', 'Déclaration explicite');
  }

  if (include('sport')) {
    const sessions = await listDaySessions(db, localDate, false);
    for (const s of sessions) {
      const parts: string[] = [];
      if (s.durationSec) parts.push(`${Math.round(s.durationSec / 60)} min`);
      if (s.reps) parts.push(formatReps(s.reps, s.activityId));
      if (s.distanceM) parts.push(`${(s.distanceM / 1000).toFixed(1)} km`);
      push('sport', s.disciplineName?.trim() || s.activityId, parts.join(' · ') || 'Séance', s.performedAt);
    }
  }

  if (include('proches')) {
    const calls = await listDayCalls(db, localDate, false);
    for (const c of calls) {
      push('proches', 'Appel', c.note?.trim() || 'Contact', c.calledAt);
    }
  }

  if (include('vape')) {
    const sessions = await db.getAllAsync<{ started_at: string; duration_sec: number | null; status: string }>(
      `SELECT started_at, duration_sec, status FROM vape_main_sessions
       WHERE status != 'voided' AND substr(started_at, 1, 10) = ?`,
      localDate,
    );
    for (const s of sessions) {
      const dur = s.duration_sec ? formatDuration(s.duration_sec) : 'en cours';
      push('vape', 'Session vape', dur, s.started_at);
    }
  }

  if (include('sans_ecran')) {
    const rows = await db.getAllAsync<{ duration_sec: number; ended_utc: string | null; started_utc: string }>(
      `SELECT duration_sec, ended_utc, started_utc FROM challenge_sessions
       WHERE type = 'no_screen' AND state = 'completed' AND user_confirmed = 1`,
    );
    const ctx = await resolveOpts(db, opts);
    for (const r of rows) {
      const anchor = r.ended_utc ?? r.started_utc;
      const d = alcoholLogicalDate(new Date(anchor), ctx.timeZone, ctx.dayStartHour);
      if (d !== localDate) continue;
      push('sans_ecran', 'Sans écran respecté', `${Math.floor(r.duration_sec / 60)} min`, anchor);
    }
  }

  if (include('divers')) {
    const rows = await diversRepo.listCompletionsForDay(db, localDate, false);
    for (const r of rows) {
      const title = DIVERS_ACTIVITY_BY_ID[r.activityId]?.title ?? 'Activité Divers';
      push('divers', title, 'Activité confirmée', r.confirmedAt);
    }
  }

  return out.sort((a, b) => (a.occurredAt ?? '').localeCompare(b.occurredAt ?? ''));
}

export async function getPornDayActions(db: Db, localDate: string, opts: BilanOpts = {}): Promise<BilanDayAction[]> {
  const out: BilanDayAction[] = [];
  const sessions = await db.getAllAsync<{ started_at: string; duration_sec: number | null; status: string; end_reason: string | null }>(
    `SELECT started_at, duration_sec, status, end_reason FROM porn_main_sessions
     WHERE status != 'voided' AND substr(started_at, 1, 10) = ?`,
    localDate,
  );
  const sym = '🎬';
  for (const s of sessions) {
    const title = s.end_reason === 'relapsed' ? 'Rechute déclarée' : 'Session pornographie';
    const dur = s.duration_sec ? `${Math.floor(s.duration_sec / 60)} min` : 'en cours';
    out.push({ categoryId: 'porn', symbol: sym, title, detail: dur, occurredAt: s.started_at });
  }
  return out;
}

export { HABIT_CATEGORY_BY_ID };