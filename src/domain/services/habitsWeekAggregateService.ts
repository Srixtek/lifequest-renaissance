import type { Db } from '../../data/db/client';
import { DAILY_HABIT_NAV_CATEGORIES } from '../../data/content/habitCategories';
import type { GoalDefinition, HabitCategoryId } from '../models/types';
import { listTrackingInRange } from '../../data/db/repositories/goalRepo';
import { formatShortWeekRangeFr, weekBoundsMondaySunday } from '../rules/weeklyTracking';
import { addDays } from '../rules/dates';
import { countActiveDaysBetween } from './bilanPeriodService';

export type HabitWeekCategoryRow = {
  categoryId: HabitCategoryId;
  sparkValues: number[];
  activeDays: number;
  weekTotal: number;
  summaryLine: string;
};

export type HabitsWeekOverview = {
  weekLabel: string;
  weekDates: string[];
  kpis: {
    activeDaysInWeek: number;
    categoriesActiveToday: number;
    peakCategoriesPerDay: number;
  };
  rows: HabitWeekCategoryRow[];
};

function formatWeekLabel(start: string, end: string): string {
  return formatShortWeekRangeFr(start, end);
}

function formatMinutesHm(totalMinutes: number): string {
  const m = Math.max(0, Math.round(totalMinutes));
  if (m < 60) return `${m} min`;
  const h = Math.floor(m / 60);
  const r = m % 60;
  return r > 0 ? `${h} h ${r} min` : `${h} h`;
}

function formatHabitWeekSummaryLine(
  categoryId: HabitCategoryId,
  weekTotal: number,
  activeDays: number,
): string {
  const active = `${activeDays} j. actifs`;
  if (activeDays === 0 && weekTotal <= 0) return active;
  switch (categoryId) {
    case 'vape':
      return weekTotal > 0 || activeDays > 0 ? `${activeDays} j. sans vape` : active;
    case 'alcool':
    case 'porn':
      return activeDays > 0 ? `${activeDays} j. sobres` : active;
    case 'sport':
    case 'sans_ecran':
      return weekTotal > 0
        ? `${formatMinutesHm(weekTotal)} · ${activeDays} j. actifs`
        : active;
    case 'proches':
      return weekTotal > 0
        ? `${Math.round(weekTotal)} appel${Math.round(weekTotal) > 1 ? 's' : ''} · ${activeDays} j. actifs`
        : active;
    case 'divers':
      return weekTotal > 0
        ? `${Math.round(weekTotal)} activité${Math.round(weekTotal) > 1 ? 's' : ''}`
        : active;
    default:
      return weekTotal > 0 ? `${Math.round(weekTotal)} · ${activeDays} j. actifs` : active;
  }
}

function dayScore(
  status: string,
  value: number | null | undefined,
): number {
  if (status !== 'success' && status !== 'partial') return 0;
  if (value != null && value > 0) return value;
  return 1;
}

export async function loadHabitsWeekOverview(
  db: Db,
  today: string,
  goalsByCategory: Record<string, GoalDefinition[]>,
  categoriesActiveToday: number,
): Promise<HabitsWeekOverview> {
  const { start, end } = weekBoundsMondaySunday(today);
  const useDates: string[] = [];
  for (let d = start; d <= end; d = addDays(d, 1)) useDates.push(d);

  const perDayCategorySets: Set<HabitCategoryId>[] = useDates.map(() => new Set());
  const rows: HabitWeekCategoryRow[] = [];

  for (const cat of DAILY_HABIT_NAV_CATEGORIES) {
    const goals = goalsByCategory[cat.id] ?? [];
    if (!goals.length) continue;
    const byDate = new Map<string, number>();
    for (const g of goals) {
      const events = await listTrackingInRange(db, g.id, useDates[0]!, useDates[useDates.length - 1]!);
      for (const e of events) {
        const sc = dayScore(e.status, e.value);
        if (sc <= 0) continue;
        byDate.set(e.localDate, (byDate.get(e.localDate) ?? 0) + sc);
      }
    }
    const sparkValues = useDates.map((d) => byDate.get(d) ?? 0);
    const activeDays = sparkValues.filter((v) => v > 0).length;
    const weekTotal = sparkValues.reduce((a, b) => a + b, 0);
    useDates.forEach((d, i) => {
      if (sparkValues[i]! > 0) perDayCategorySets[i]!.add(cat.id);
    });
    const summaryLine = formatHabitWeekSummaryLine(cat.id, weekTotal, activeDays);
    rows.push({
      categoryId: cat.id,
      sparkValues,
      activeDays,
      weekTotal,
      summaryLine,
    });
  }

  const peakCategoriesPerDay = perDayCategorySets.reduce((m, s) => Math.max(m, s.size), 0);
  const activeDaysInWeek = await countActiveDaysBetween(db, useDates[0]!, useDates[useDates.length - 1]!);

  return {
    weekLabel: formatWeekLabel(start, end),
    weekDates: useDates,
    kpis: {
      activeDaysInWeek,
      categoriesActiveToday,
      peakCategoriesPerDay,
    },
    rows,
  };
}