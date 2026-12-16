import type { Db } from '../../data/db/client';
import { addDays, rangeDates } from '../rules/dates';
import { datesInMonth, parseYearMonth } from '../rules/bilanCalendar';
import type { BilanOpts, BilanPeriod } from './bilanAnalyticsService';
import { periodRange } from './bilanAnalyticsService';
import * as profileRepo from '../../data/db/repositories/profileRepo';
import { alcoholLogicalDate } from '../rules/alcohol';

export type BilanResolvedRange = {
  from: string;
  to: string;
  dates: string[];
  label: string;
};

async function resolveCtx(db: Db, opts: BilanOpts = {}) {
  const profile = await profileRepo.getProfile(db);
  const now = opts.now ?? new Date();
  const timeZone = opts.timeZone ?? profile?.timezone ?? undefined;
  const dayStartHour = opts.dayStartHour ?? profile?.dayStartHour ?? 4;
  const today = alcoholLogicalDate(now, timeZone, dayStartHour);
  return { now, timeZone, dayStartHour, today };
}

/** Première date locale connue (trackers, journal, points). */
export async function earliestActivityLocalDate(db: Db): Promise<string | null> {
  const row = await db.getFirstAsync<{ min_d: string | null }>(
    `SELECT MIN(local_date) AS min_d FROM (
       SELECT local_date FROM sport_sessions WHERE local_date IS NOT NULL
       UNION SELECT local_date FROM proches_calls WHERE local_date IS NOT NULL
       UNION SELECT local_date FROM divers_completions WHERE local_date IS NOT NULL
       UNION SELECT local_date FROM lifestyle_routine_runs WHERE local_date IS NOT NULL
       UNION SELECT local_date FROM alcohol_zero_days WHERE local_date IS NOT NULL
       UNION SELECT local_date FROM alcohol_consumptions WHERE local_date IS NOT NULL
       UNION SELECT local_date FROM journal_entries WHERE local_date IS NOT NULL
     )`,
  );
  const d = row?.min_d;
  return d && /^\d{4}-\d{2}-\d{2}$/.test(d) ? d : null;
}

export async function resolveBilanRange(
  db: Db,
  period: BilanPeriod,
  anchorDate: string,
  opts: BilanOpts = {},
): Promise<BilanResolvedRange> {
  const ctx = await resolveCtx(db, opts);
  let dates: string[];
  if (period === 'all') {
    const start = (await earliestActivityLocalDate(db)) ?? ctx.today;
    const dayCount = Math.max(1, Math.floor((Date.parse(ctx.today) - Date.parse(start)) / 86400000) + 1);
    dates = rangeDates(ctx.today, dayCount);
  } else {
    dates = periodRange(period, anchorDate, ctx.today);
  }
  const from = dates[0]!;
  const to = dates[dates.length - 1]!;
  const label = formatBilanPeriodLabel(period, from, to);
  return { from, to, dates, label };
}

export function previousBilanRange(range: BilanResolvedRange): BilanResolvedRange | null {
  const len = range.dates.length;
  if (len === 0) return null;
  const prevEnd = addDays(range.from, -1);
  const prevDates = rangeDates(prevEnd, len);
  if (prevDates.length !== len) return null;
  return {
    from: prevDates[0]!,
    to: prevDates[prevDates.length - 1]!,
    dates: prevDates,
    label: formatBilanPeriodLabel('30d', prevDates[0]!, prevDates[prevDates.length - 1]!),
  };
}

export function formatBilanPeriodLabel(period: BilanPeriod, from: string, to: string): string {
  const fr = (d: string) => {
    const [y, m, day] = d.split('-').map(Number);
    return `${String(day).padStart(2, '0')}/${String(m).padStart(2, '0')}/${y}`;
  };
  if (period === 'month') {
    const { year, month } = parseYearMonth(from);
    const monthDays = datesInMonth(year, month);
    return `Mois ${fr(monthDays[0]!)} → ${fr(monthDays[monthDays.length - 1]!)}`;
  }
  if (period === 'all') return `Depuis le début · ${fr(from)} → ${fr(to)}`;
  return `${fr(from)} → ${fr(to)}`;
}

/** Jours avec au moins une trace tracker / routine / alcool / journal. */
export async function countActiveDaysBetween(db: Db, from: string, to: string): Promise<number> {
  const r = await db.getFirstAsync<{ c: number }>(
    `SELECT COUNT(DISTINCT local_date) AS c FROM (
       SELECT local_date FROM sport_sessions WHERE status = 'active' AND local_date BETWEEN ? AND ?
       UNION SELECT local_date FROM proches_calls WHERE status = 'active' AND local_date BETWEEN ? AND ?
       UNION SELECT local_date FROM divers_completions WHERE status = 'active' AND local_date BETWEEN ? AND ?
       UNION SELECT local_date FROM lifestyle_routine_runs WHERE status = 'completed' AND local_date BETWEEN ? AND ?
       UNION SELECT local_date FROM alcohol_zero_days WHERE local_date BETWEEN ? AND ?
       UNION SELECT local_date FROM alcohol_consumptions WHERE local_date BETWEEN ? AND ?
       UNION SELECT local_date FROM journal_entries WHERE local_date BETWEEN ? AND ?
     )`,
    from,
    to,
    from,
    to,
    from,
    to,
    from,
    to,
    from,
    to,
    from,
    to,
    from,
    to,
    from,
    to,
  );
  return Number(r?.c ?? 0);
}

export type LedgerPeriodBreakdown = {
  net: number;
  fromActivities: number;
  fromAchievements: number;
  corrections: number;
};

export async function ledgerPeriodBreakdown(db: Db, from: string, to: string): Promise<LedgerPeriodBreakdown> {
  const rows = await db.getAllAsync<{ amount: number; evidence_key: string | null }>(
    `SELECT amount, evidence_key FROM lifestyle_points_ledger
     WHERE substr(occurred_at, 1, 10) >= ? AND substr(occurred_at, 1, 10) <= ?`,
    from,
    to,
  );
  let fromActivities = 0;
  let fromAchievements = 0;
  let corrections = 0;
  for (const row of rows) {
    const amt = Number(row.amount);
    if (amt < 0) {
      corrections += amt;
      continue;
    }
    const ek = row.evidence_key ?? '';
    if (ek.startsWith('lifestyle-achievement:')) fromAchievements += amt;
    else fromActivities += amt;
  }
  return {
    net: fromActivities + fromAchievements + corrections,
    fromActivities,
    fromAchievements,
    corrections,
  };
}

export async function countCompletedRoutinesBetween(db: Db, from: string, to: string): Promise<number> {
  const r = await db.getFirstAsync<{ c: number }>(
    `SELECT COUNT(*) AS c FROM lifestyle_routine_runs WHERE status = 'completed' AND local_date BETWEEN ? AND ?`,
    from,
    to,
  );
  return Number(r?.c ?? 0);
}

/** Comparaison chiffrée ; pas de % si la période précédente vaut 0. */
export function formatCountDelta(current: number, previous: number): string | null {
  if (previous === 0) return null;
  const delta = current - previous;
  if (delta === 0) return 'identique à la période précédente';
  const sign = delta > 0 ? '+' : '';
  return `${sign}${delta} vs période précédente`;
}