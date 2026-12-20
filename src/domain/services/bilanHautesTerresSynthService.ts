import type { Db } from '../../data/db/client';
import { HABIT_CATEGORY_BY_ID, DAILY_HABIT_NAV_CATEGORIES } from '../../data/content/habitCategories';
import type { HabitCategoryId } from '../models/types';
import { bucketLabel, chartBuckets, type BilanOpts, type BilanPeriod } from './bilanAnalyticsService';
import {
  countActiveDaysBetween,
  formatCountDelta,
  previousBilanRange,
  resolveBilanRange,
} from './bilanPeriodService';

export type BilanHautesTerresSynth = {
  activeDays: number;
  deltaLabel: string | null;
  maxStreakDays: number;
  prevActiveDays: number;
  histogram: { label: string; value: number }[];
  regularity: { categoryId: HabitCategoryId; label: string; color: string; days: number; periodDays: number }[];
};

async function activeDatesSet(db: Db, from: string, to: string): Promise<Set<string>> {
  const rows = await db.getAllAsync<{ local_date: string }>(
    `SELECT DISTINCT local_date FROM (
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
  );
  return new Set(rows.map((r) => r.local_date));
}

export function longestActiveStreak(dates: string[], active: Set<string>): number {
  let best = 0;
  let cur = 0;
  for (const d of dates) {
    if (active.has(d)) {
      cur += 1;
      best = Math.max(best, cur);
    } else {
      cur = 0;
    }
  }
  return best;
}

async function categoriesFilledPerDay(db: Db, dates: string[]): Promise<number[]> {
  if (dates.length === 0) return [];
  const from = dates[0]!;
  const to = dates[dates.length - 1]!;
  const sets = new Map<string, Set<HabitCategoryId>>();
  const add = (localDate: string, cat: HabitCategoryId) => {
    if (!sets.has(localDate)) sets.set(localDate, new Set());
    sets.get(localDate)!.add(cat);
  };
  const sport = await db.getAllAsync<{ local_date: string }>(
    `SELECT DISTINCT local_date FROM sport_sessions WHERE status = 'active' AND local_date BETWEEN ? AND ?`,
    from,
    to,
  );
  sport.forEach((r) => add(r.local_date, 'sport'));
  const proches = await db.getAllAsync<{ local_date: string }>(
    `SELECT DISTINCT local_date FROM proches_calls WHERE status = 'active' AND local_date BETWEEN ? AND ?`,
    from,
    to,
  );
  proches.forEach((r) => add(r.local_date, 'proches'));
  const divers = await db.getAllAsync<{ local_date: string }>(
    `SELECT DISTINCT local_date FROM divers_completions WHERE status = 'active' AND local_date BETWEEN ? AND ?`,
    from,
    to,
  );
  divers.forEach((r) => add(r.local_date, 'divers'));
  const screen = await db.getAllAsync<{ local_date: string }>(
    `SELECT DISTINCT substr(COALESCE(ended_utc, started_utc), 1, 10) AS local_date
     FROM challenge_sessions WHERE type = 'no_screen' AND state = 'completed' AND user_confirmed = 1
       AND substr(COALESCE(ended_utc, started_utc), 1, 10) BETWEEN ? AND ?`,
    from,
    to,
  );
  screen.forEach((r) => add(r.local_date, 'sans_ecran'));
  const alcool = await db.getAllAsync<{ local_date: string }>(
    `SELECT DISTINCT local_date FROM alcohol_zero_days WHERE local_date BETWEEN ? AND ?
     UNION SELECT DISTINCT local_date FROM alcohol_consumptions WHERE local_date BETWEEN ? AND ?`,
    from,
    to,
    from,
    to,
  );
  alcool.forEach((r) => add(r.local_date, 'alcool'));
  const vape = await db.getAllAsync<{ local_date: string }>(
    `SELECT DISTINCT substr(started_at, 1, 10) AS local_date FROM vape_main_sessions
     WHERE status = 'closed' AND substr(started_at, 1, 10) BETWEEN ? AND ?`,
    from,
    to,
  );
  vape.forEach((r) => add(r.local_date, 'vape'));
  const porn = await db.getAllAsync<{ local_date: string }>(
    `SELECT DISTINCT substr(started_at, 1, 10) AS local_date FROM porn_main_sessions
     WHERE status = 'closed' AND substr(started_at, 1, 10) BETWEEN ? AND ?`,
    from,
    to,
  );
  porn.forEach((r) => add(r.local_date, 'porn'));
  return dates.map((d) => sets.get(d)?.size ?? 0);
}

async function categoryActiveDays(
  db: Db,
  categoryId: HabitCategoryId,
  from: string,
  to: string,
): Promise<number> {
  switch (categoryId) {
    case 'sport': {
      const r = await db.getFirstAsync<{ c: number }>(
        `SELECT COUNT(DISTINCT local_date) AS c FROM sport_sessions WHERE status = 'active' AND local_date BETWEEN ? AND ?`,
        from,
        to,
      );
      return Number(r?.c ?? 0);
    }
    case 'proches': {
      const r = await db.getFirstAsync<{ c: number }>(
        `SELECT COUNT(DISTINCT local_date) AS c FROM proches_calls WHERE status = 'active' AND local_date BETWEEN ? AND ?`,
        from,
        to,
      );
      return Number(r?.c ?? 0);
    }
    case 'divers': {
      const r = await db.getFirstAsync<{ c: number }>(
        `SELECT COUNT(DISTINCT local_date) AS c FROM divers_completions WHERE status = 'active' AND local_date BETWEEN ? AND ?`,
        from,
        to,
      );
      return Number(r?.c ?? 0);
    }
    case 'sans_ecran': {
      const r = await db.getFirstAsync<{ c: number }>(
        `SELECT COUNT(DISTINCT substr(COALESCE(ended_utc, started_utc), 1, 10)) AS c
         FROM challenge_sessions WHERE type = 'no_screen' AND state = 'completed' AND user_confirmed = 1
           AND substr(COALESCE(ended_utc, started_utc), 1, 10) BETWEEN ? AND ?`,
        from,
        to,
      );
      return Number(r?.c ?? 0);
    }
    case 'alcool': {
      const r = await db.getFirstAsync<{ c: number }>(
        `SELECT COUNT(DISTINCT local_date) AS c FROM (
           SELECT local_date FROM alcohol_zero_days WHERE local_date BETWEEN ? AND ?
           UNION SELECT local_date FROM alcohol_consumptions WHERE local_date BETWEEN ? AND ?
         )`,
        from,
        to,
        from,
        to,
      );
      return Number(r?.c ?? 0);
    }
    case 'vape': {
      const r = await db.getFirstAsync<{ c: number }>(
        `SELECT COUNT(DISTINCT substr(started_at, 1, 10)) AS c
         FROM vape_main_sessions WHERE status = 'closed'
           AND substr(started_at, 1, 10) BETWEEN ? AND ?`,
        from,
        to,
      );
      return Number(r?.c ?? 0);
    }
    case 'porn': {
      const r = await db.getFirstAsync<{ c: number }>(
        `SELECT COUNT(DISTINCT substr(started_at, 1, 10)) AS c
         FROM porn_main_sessions WHERE status = 'closed'
           AND substr(started_at, 1, 10) BETWEEN ? AND ?`,
        from,
        to,
      );
      return Number(r?.c ?? 0);
    }
    default:
      return 0;
  }
}

export async function loadBilanHautesTerresSynth(
  db: Db,
  period: BilanPeriod,
  anchorDate: string,
  opts: BilanOpts = {},
): Promise<BilanHautesTerresSynth> {
  const range = await resolveBilanRange(db, period, anchorDate, opts);
  const prev = previousBilanRange(range);
  const activeDays = await countActiveDaysBetween(db, range.from, range.to);
  const prevActiveDays = prev ? await countActiveDaysBetween(db, prev.from, prev.to) : 0;
  const activeSet = await activeDatesSet(db, range.from, range.to);
  const maxStreakDays = longestActiveStreak(range.dates, activeSet);
  const perDay = await categoriesFilledPerDay(db, range.dates);
  const { groups } = chartBuckets(range.dates);
  const histogram = groups.map((grp) => {
    const slice = grp.map((d) => perDay[range.dates.indexOf(d)] ?? 0);
    const avg = slice.length ? slice.reduce((a, b) => a + b, 0) / slice.length : 0;
    return { label: bucketLabel(grp), value: Math.round(avg * 10) / 10 };
  });
  const periodDays = range.dates.length;
  const regularity = [];
  for (const c of DAILY_HABIT_NAV_CATEGORIES) {
    const days = await categoryActiveDays(db, c.id, range.from, range.to);
    regularity.push({
      categoryId: c.id,
      label: HABIT_CATEGORY_BY_ID[c.id].label,
      color: HABIT_CATEGORY_BY_ID[c.id].color,
      days,
      periodDays,
    });
  }
  return {
    activeDays,
    deltaLabel: formatCountDelta(activeDays, prevActiveDays),
    maxStreakDays,
    prevActiveDays,
    histogram,
    regularity,
  };
}