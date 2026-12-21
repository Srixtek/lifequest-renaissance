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
import {
  categoryDocumentedDaySet,
  unionAllDocumentedDaysBetween,
} from './habitCategoryDocumentedDaysService';

export type BilanHautesTerresSynth = {
  activeDays: number;
  deltaLabel: string | null;
  maxStreakDays: number;
  prevActiveDays: number;
  histogram: { label: string; value: number }[];
  regularity: { categoryId: HabitCategoryId; label: string; color: string; days: number; periodDays: number }[];
};

async function activeDatesSet(db: Db, from: string, to: string, opts: BilanOpts = {}): Promise<Set<string>> {
  return unionAllDocumentedDaysBetween(db, from, to, opts);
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

async function categoriesFilledPerDay(
  db: Db,
  dates: string[],
  opts: BilanOpts = {},
): Promise<number[]> {
  if (dates.length === 0) return [];
  const from = dates[0]!;
  const to = dates[dates.length - 1]!;
  const perCat = await Promise.all(
    DAILY_HABIT_NAV_CATEGORIES.map((c) => categoryDocumentedDaySet(db, c.id, from, to, opts)),
  );
  return dates.map((d) => {
    let n = 0;
    for (const set of perCat) if (set.has(d)) n += 1;
    return n;
  });
}

async function categoryActiveDays(
  db: Db,
  categoryId: HabitCategoryId,
  from: string,
  to: string,
  opts: BilanOpts = {},
): Promise<number> {
  if (categoryId === 'personnel') return 0;
  return (await categoryDocumentedDaySet(db, categoryId, from, to, opts)).size;
}

export async function loadBilanHautesTerresSynth(
  db: Db,
  period: BilanPeriod,
  anchorDate: string,
  opts: BilanOpts = {},
): Promise<BilanHautesTerresSynth> {
  const range = await resolveBilanRange(db, period, anchorDate, opts);
  const prev = previousBilanRange(range);
  const activeDays = await countActiveDaysBetween(db, range.from, range.to, opts);
  const prevActiveDays = prev ? await countActiveDaysBetween(db, prev.from, prev.to, opts) : 0;
  const activeSet = await activeDatesSet(db, range.from, range.to, opts);
  const maxStreakDays = longestActiveStreak(range.dates, activeSet);
  const perDay = await categoriesFilledPerDay(db, range.dates, opts);
  const { groups } = chartBuckets(range.dates);
  const histogram = groups.map((grp) => {
    const slice = grp.map((d) => perDay[range.dates.indexOf(d)] ?? 0);
    const avg = slice.length ? slice.reduce((a, b) => a + b, 0) / slice.length : 0;
    return { label: bucketLabel(grp), value: Math.round(avg * 10) / 10 };
  });
  const periodDays = range.dates.length;
  const regularity = [];
  for (const c of DAILY_HABIT_NAV_CATEGORIES) {
    const days = await categoryActiveDays(db, c.id, range.from, range.to, opts);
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