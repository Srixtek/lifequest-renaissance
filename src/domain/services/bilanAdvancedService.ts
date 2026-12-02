import type { Db } from '../../data/db/client';
import type { HabitCategoryId } from '../models/types';
import { HABIT_CATEGORIES, HABIT_CATEGORY_BY_ID } from '../../data/content/habitCategories';
import { DIVERS_ACTIVITY_BY_ID } from '../../data/content/diversActivities';
import * as vapeMainRepo from '../../data/db/repositories/vapeMainRepo';
import * as pornMainRepo from '../../data/db/repositories/pornMainRepo';
import * as alcoholAbstinenceRepo from '../../data/db/repositories/alcoholAbstinenceRepo';
import * as challengeSessionRepo from '../../data/db/repositories/challengeSessionRepo';
import {
  type BilanKpiLine,
  type BilanPeriod,
  type ChartBucket,
  bilanPeriodAnchor,
  chartBuckets,
  bucketLabel,
  periodRange,
  type BilanOpts,
  type BilanChartUnit,
  sumWalkDistanceMDeduped,
  bestWalkDistanceM,
} from './bilanAnalyticsService';
import * as profileRepo from '../../data/db/repositories/profileRepo';
import { alcoholLogicalDate } from '../rules/alcohol';
import { datesInMonth, formatYearMonth, parseYearMonth } from '../rules/bilanCalendar';
import type { BilanDayVisual, BilanMonthDay } from './bilanAnalyticsService';

export type BilanViewTab = 'overview' | 'calendar' | 'category';

/** Filtre Bilan : catégories habitudes + pornographie (tables 023, distincte de masturbation). */
export type BilanCategoryFilter = HabitCategoryId | 'porn' | null;

export const BILAN_EXTRA_CATEGORIES = {
  porn: { id: 'porn' as const, label: 'Pornographie', symbol: '🎬', color: '#8B6B9E', emptyHint: 'Chrono pornographie — distinct de la régulation personnelle.' },
};

export interface BilanOverviewLine {
  label: string;
  value: string;
}

export interface BilanRecordLine {
  label: string;
  value: string;
  scope: 'historique' | 'periode';
}

export interface BilanDistributionSlice {
  label: string;
  value: number;
  color: string;
}

export interface BilanCategoryActivityLine {
  categoryId: HabitCategoryId | 'porn';
  label: string;
  count: number;
  color: string;
}

async function resolveToday(db: Db, opts: BilanOpts = {}) {
  const profile = await profileRepo.getProfile(db);
  const now = opts.now ?? new Date();
  const timeZone = opts.timeZone ?? profile?.timezone ?? undefined;
  const dayStartHour = opts.dayStartHour ?? profile?.dayStartHour ?? 4;
  const today = alcoholLogicalDate(now, timeZone, dayStartHour);
  return { now, timeZone, dayStartHour, today };
}

export async function countQuestsClaimedInPeriod(db: Db, from: string, to: string): Promise<number> {
  const renewable = await db.getFirstAsync<{ c: number }>(
    `SELECT COUNT(*) AS c FROM renewable_quest_instances
     WHERE status = 'claimed' AND substr(claimed_at, 1, 10) >= ? AND substr(claimed_at, 1, 10) <= ?`,
    from,
    to,
  );
  const board = await db.getFirstAsync<{ c: number }>(
    `SELECT COUNT(*) AS c FROM quest_instances
     WHERE status = 'claimed' AND substr(COALESCE(claimed_at, completed_at), 1, 10) >= ?
       AND substr(COALESCE(claimed_at, completed_at), 1, 10) <= ?`,
    from,
    to,
  );
  return Number(renewable?.c ?? 0) + Number(board?.c ?? 0);
}

/** Preuves d'actions réelles enregistrées (une ligne par evidence_key, pas de double compte tracker). */
export async function countRealActionProofsInPeriod(db: Db, from: string, to: string): Promise<number> {
  const r = await db.getFirstAsync<{ c: number }>(
    `SELECT COUNT(DISTINCT evidence_group) AS c FROM real_action_base_rewards
     WHERE substr(occurred_at, 1, 10) >= ? AND substr(occurred_at, 1, 10) <= ?`,
    from,
    to,
  );
  return Number(r?.c ?? 0);
}

export async function getBilanOverview(
  db: Db,
  period: BilanPeriod,
  anchorDate: string,
  opts: BilanOpts = {},
): Promise<BilanOverviewLine[]> {
  const ctx = await resolveToday(db, opts);
  const range = periodRange(period, anchorDate, ctx.today);
  const from = range[0];
  const to = range[range.length - 1];
  const quests = await countQuestsClaimedInPeriod(db, from, to);
  const actions = await countRealActionProofsInPeriod(db, from, to);
  const vapeRecord = await vapeMainRepo.bestClosedDurationSec(db, null);
  const pornRecord = await pornMainRepo.bestClosedDurationSec(db, null);
  const screenBest = await challengeSessionRepo.bestValidatedMinutes(db, 'no_screen');
  return [
    { label: 'Quêtes accomplies', value: String(quests) },
    { label: 'Actions réelles', value: String(actions) },
    { label: 'Record vape', value: vapeRecord > 0 ? formatDuration(vapeRecord) : '—' },
    { label: 'Record pornographie', value: pornRecord > 0 ? formatDuration(pornRecord) : '—' },
    { label: 'Record sans écran', value: screenBest != null ? `${screenBest} min` : '—' },
  ];
}

export async function getBilanRecords(
  db: Db,
  category: BilanCategoryFilter,
  period: BilanPeriod,
  anchorDate: string,
  opts: BilanOpts = {},
): Promise<BilanRecordLine[]> {
  const ctx = await resolveToday(db, opts);
  const range = periodRange(period, anchorDate, ctx.today);
  const from = range[0];
  const to = range[range.length - 1];
  const out: BilanRecordLine[] = [];

  if (category == null || category === 'vape') {
    const hist = await vapeMainRepo.bestClosedDurationSec(db, null);
    out.push({ label: 'Record abstinence vape', value: hist > 0 ? formatDuration(hist) : '—', scope: 'historique' });
    const periodBest = await bestVapeDurationBetween(db, from, to);
    out.push({ label: 'Meilleure période vape', value: periodBest > 0 ? formatDuration(periodBest) : '—', scope: 'periode' });
  }
  if (category == null || category === 'porn') {
    const hist = await pornMainRepo.bestClosedDurationSec(db, null);
    out.push({ label: 'Record abstinence pornographie', value: hist > 0 ? formatDuration(hist) : '—', scope: 'historique' });
    const periodBest = await bestPornDurationBetween(db, from, to);
    out.push({ label: 'Meilleure période pornographie', value: periodBest > 0 ? formatDuration(periodBest) : '—', scope: 'periode' });
  }
  if (category == null || category === 'sport') {
    const hist = await db.getFirstAsync<{ reps: number }>(
      `SELECT MAX(reps) AS reps FROM sport_sessions
       WHERE status = 'active' AND activity_id = 'pushups' AND reps IS NOT NULL`,
    );
    out.push({ label: 'Record pompes (séance)', value: hist?.reps ? String(hist.reps) : '—', scope: 'historique' });
    const walkRecord = await bestWalkDistanceM(db);
    out.push({
      label: 'Record marche (km)',
      value: walkRecord > 0 ? `${(walkRecord / 1000).toLocaleString('fr-FR', { maximumFractionDigits: 2 })} km` : '—',
      scope: 'historique',
    });
    const periodMin = await sumSportMinutesDeduped(db, from, to);
    out.push({ label: 'Minutes sport (période)', value: String(periodMin), scope: 'periode' });
    const periodWalk = await sumWalkDistanceMDeduped(db, from, to);
    out.push({
      label: 'Marche (période)',
      value: periodWalk > 0 ? `${(periodWalk / 1000).toLocaleString('fr-FR', { maximumFractionDigits: 2 })} km` : '—',
      scope: 'periode',
    });
  }
  if (category == null || category === 'sans_ecran') {
    const hist = await challengeSessionRepo.bestValidatedMinutes(db, 'no_screen');
    out.push({ label: 'Meilleure session sans écran', value: hist != null ? `${hist} min` : '—', scope: 'historique' });
  }
  if (category == null || category === 'alcool') {
    const hist = await alcoholAbstinenceRepo.bestClosedDurationSec(db, null);
    out.push({
      label: 'Record abstinence alcool (chrono)',
      value: hist > 0 ? formatDuration(hist) : '—',
      scope: 'historique',
    });
    const periodBest = await bestAlcoholAbstinenceBetween(db, from, to);
    out.push({
      label: 'Meilleure période abstinence alcool',
      value: periodBest > 0 ? formatDuration(periodBest) : '—',
      scope: 'periode',
    });
  }

  return out;
}

async function bestAlcoholAbstinenceBetween(db: Db, from: string, to: string): Promise<number> {
  const r = await db.getFirstAsync<{ m: number }>(
    `SELECT MAX(duration_sec) AS m FROM alcohol_abstinence_sessions
     WHERE status = 'closed' AND duration_sec IS NOT NULL
       AND substr(started_at, 1, 10) >= ? AND substr(COALESCE(ended_at, started_at), 1, 10) <= ?`,
    from,
    to,
  );
  return Number(r?.m ?? 0);
}

async function bestVapeDurationBetween(db: Db, from: string, to: string): Promise<number> {
  const r = await db.getFirstAsync<{ m: number }>(
    `SELECT MAX(duration_sec) AS m FROM vape_main_sessions
     WHERE status = 'closed' AND duration_sec IS NOT NULL
       AND substr(started_at, 1, 10) >= ? AND substr(COALESCE(ended_at, started_at), 1, 10) <= ?`,
    from,
    to,
  );
  return Number(r?.m ?? 0);
}

async function bestPornDurationBetween(db: Db, from: string, to: string): Promise<number> {
  const r = await db.getFirstAsync<{ m: number }>(
    `SELECT MAX(duration_sec) AS m FROM porn_main_sessions
     WHERE status = 'closed' AND duration_sec IS NOT NULL
       AND substr(started_at, 1, 10) >= ? AND substr(COALESCE(ended_at, started_at), 1, 10) <= ?`,
    from,
    to,
  );
  return Number(r?.m ?? 0);
}

async function sumSportMinutesDeduped(db: Db, from: string, to: string): Promise<number> {
  const rows = await db.getFirstAsync<{ sec: number }>(
    `SELECT COALESCE(SUM(duration_sec), 0) AS sec FROM sport_sessions
     WHERE status = 'active' AND local_date BETWEEN ? AND ?`,
    from,
    to,
  );
  return Math.floor(Number(rows?.sec ?? 0) / 60);
}

async function countCategoryActivity(
  db: Db,
  categoryId: HabitCategoryId | 'porn',
  from: string,
  to: string,
): Promise<number> {
  switch (categoryId) {
    case 'sport': {
      const r = await db.getFirstAsync<{ c: number }>(
        `SELECT COUNT(*) AS c FROM sport_sessions WHERE status = 'active' AND local_date BETWEEN ? AND ?`,
        from,
        to,
      );
      return Number(r?.c ?? 0);
    }
    case 'proches': {
      const r = await db.getFirstAsync<{ c: number }>(
        `SELECT COUNT(*) AS c FROM proches_calls WHERE status = 'active' AND substr(called_at, 1, 10) >= ? AND substr(called_at, 1, 10) <= ?`,
        from,
        to,
      );
      return Number(r?.c ?? 0);
    }
    case 'divers': {
      const r = await db.getFirstAsync<{ c: number }>(
        `SELECT COUNT(*) AS c FROM divers_completions WHERE status = 'active' AND local_date BETWEEN ? AND ?`,
        from,
        to,
      );
      return Number(r?.c ?? 0);
    }
    case 'vape': {
      const r = await db.getFirstAsync<{ c: number }>(
        `SELECT COUNT(*) AS c FROM vape_main_sessions WHERE status = 'closed' AND substr(started_at, 1, 10) BETWEEN ? AND ?`,
        from,
        to,
      );
      return Number(r?.c ?? 0);
    }
    case 'porn': {
      const r = await db.getFirstAsync<{ c: number }>(
        `SELECT COUNT(*) AS c FROM porn_main_sessions WHERE status = 'closed' AND substr(started_at, 1, 10) BETWEEN ? AND ?`,
        from,
        to,
      );
      return Number(r?.c ?? 0);
    }
    case 'alcool': {
      const cons = await db.getFirstAsync<{ c: number }>(
        `SELECT COUNT(*) AS c FROM alcohol_consumptions WHERE status = 'active' AND local_date BETWEEN ? AND ?`,
        from,
        to,
      );
      const abst = await db.getFirstAsync<{ c: number }>(
        `SELECT COUNT(*) AS c FROM alcohol_abstinence_sessions
         WHERE status = 'closed' AND substr(started_at, 1, 10) >= ? AND substr(COALESCE(ended_at, started_at), 1, 10) <= ?`,
        from,
        to,
      );
      return Number(cons?.c ?? 0) + Number(abst?.c ?? 0);
    }
    case 'sans_ecran': {
      const r = await db.getFirstAsync<{ c: number }>(
        `SELECT COUNT(*) AS c FROM challenge_sessions
         WHERE type = 'no_screen' AND state = 'completed' AND user_confirmed = 1
           AND substr(COALESCE(ended_utc, started_utc), 1, 10) >= ?
           AND substr(COALESCE(ended_utc, started_utc), 1, 10) <= ?`,
        from,
        to,
      );
      return Number(r?.c ?? 0);
    }
    case 'personnel': {
      const r = await db.getFirstAsync<{ c: number }>(
        `SELECT COUNT(*) AS c FROM renewable_quest_instances
         WHERE category = 'personnel' AND status = 'claimed'
           AND substr(COALESCE(claimed_at, updated_at), 1, 10) BETWEEN ? AND ?`,
        from,
        to,
      );
      return Number(r?.c ?? 0);
    }
    default:
      return 0;
  }
}

export async function getBilanSevenCategoryActivity(
  db: Db,
  period: BilanPeriod,
  anchorDate: string,
  opts: BilanOpts = {},
): Promise<BilanCategoryActivityLine[]> {
  const ctx = await resolveToday(db, opts);
  const range = periodRange(period, anchorDate, ctx.today);
  const from = range[0];
  const to = range[range.length - 1];
  const lines: BilanCategoryActivityLine[] = [];
  for (const c of HABIT_CATEGORIES) {
    lines.push({
      categoryId: c.id,
      label: c.label,
      color: c.color,
      count: await countCategoryActivity(db, c.id, from, to),
    });
  }
  lines.push({
    categoryId: 'porn',
    label: BILAN_EXTRA_CATEGORIES.porn.label,
    color: BILAN_EXTRA_CATEGORIES.porn.color,
    count: await countCategoryActivity(db, 'porn', from, to),
  });
  return lines;
}

export async function getCategoryDistribution(
  db: Db,
  period: BilanPeriod,
  anchorDate: string,
  opts: BilanOpts = {},
): Promise<BilanDistributionSlice[]> {
  const activity = await getBilanSevenCategoryActivity(db, period, anchorDate, opts);
  const total = activity.reduce((s, x) => s + x.count, 0) || 1;
  return activity
    .filter((x) => x.count > 0)
    .map((x) => ({
      label: x.label,
      value: Math.round((x.count / total) * 100),
      color: x.color,
    }));
}

export async function getEvolutionSeries(
  db: Db,
  category: BilanCategoryFilter,
  period: BilanPeriod,
  anchorDate: string,
  opts: BilanOpts = {},
): Promise<ChartBucket[]> {
  const ctx = await resolveToday(db, opts);
  const dates = periodRange(period, anchorDate, ctx.today);
  const { groups } = chartBuckets(dates);
  const buckets: ChartBucket[] = [];
  for (const grp of groups) {
    const metric = await bucketMetricForCategory(db, category, grp[0]!, grp[grp.length - 1]!);
    buckets.push({
      label: bucketLabel(grp),
      startDate: grp[0]!,
      endDate: grp[grp.length - 1]!,
      value: metric.value,
      unit: metric.unit,
    });
  }
  return buckets;
}

export function evolutionSeriesUnit(buckets: ChartBucket[], category: BilanCategoryFilter): BilanChartUnit | null {
  const hit = buckets.find((b) => b.value != null && b.value > 0 && b.unit);
  if (hit?.unit) return hit.unit;
  if (category === 'sport') return 'min';
  if (category === 'alcool') return 'g';
  if (category === 'personnel' || category === 'proches' || category === 'divers') return 'count';
  if (category == null) return 'count';
  return null;
}

async function bucketMetricForCategory(
  db: Db,
  category: BilanCategoryFilter,
  from: string,
  to: string,
): Promise<{ value: number | null; unit: BilanChartUnit }> {
  if (category == null) {
    const n = await countRealActionProofsInPeriod(db, from, to);
    return { value: n > 0 ? n : null, unit: 'count' };
  }
  switch (category) {
    case 'sport': {
      const walkM = await sumWalkDistanceMDeduped(db, from, to);
      if (walkM > 0) return { value: Math.round(walkM / 100) / 10, unit: 'km' };
      const min = await sumSportMinutesDeduped(db, from, to);
      return { value: min > 0 ? min : null, unit: 'min' };
    }
    case 'alcool': {
      const abst = await db.getFirstAsync<{ m: number }>(
        `SELECT MAX(duration_sec) AS m FROM alcohol_abstinence_sessions
         WHERE status = 'closed' AND duration_sec IS NOT NULL
           AND substr(started_at, 1, 10) >= ? AND substr(COALESCE(ended_at, started_at), 1, 10) <= ?`,
        from,
        to,
      );
      const min = Math.round(Number(abst?.m ?? 0) / 60);
      if (min > 0) return { value: min, unit: 'min' };
      const r = await db.getFirstAsync<{ mg: number }>(
        `SELECT COALESCE(SUM(alcohol_mg), 0) AS mg FROM alcohol_consumptions
         WHERE status = 'active' AND local_date BETWEEN ? AND ?`,
        from,
        to,
      );
      const mg = Number(r?.mg ?? 0);
      return { value: mg > 0 ? Math.round(mg / 1000) : null, unit: 'g' };
    }
    case 'proches': {
      const r = await db.getFirstAsync<{ c: number }>(
        `SELECT COUNT(*) AS c FROM proches_calls WHERE status = 'active'
           AND substr(called_at, 1, 10) >= ? AND substr(called_at, 1, 10) <= ?`,
        from,
        to,
      );
      const c = Number(r?.c ?? 0);
      return { value: c > 0 ? c : null, unit: 'count' };
    }
    case 'divers': {
      const r = await db.getFirstAsync<{ c: number }>(
        `SELECT COUNT(*) AS c FROM divers_completions WHERE status = 'active' AND local_date BETWEEN ? AND ?`,
        from,
        to,
      );
      const c = Number(r?.c ?? 0);
      return { value: c > 0 ? c : null, unit: 'count' };
    }
    case 'vape':
    case 'porn': {
      const table = category === 'vape' ? 'vape_main_sessions' : 'porn_main_sessions';
      const r = await db.getFirstAsync<{ m: number }>(
        `SELECT MAX(duration_sec) AS m FROM ${table}
         WHERE status = 'closed' AND duration_sec IS NOT NULL
           AND substr(started_at, 1, 10) >= ? AND substr(COALESCE(ended_at, started_at), 1, 10) <= ?`,
        from,
        to,
      );
      const min = Math.round(Number(r?.m ?? 0) / 60);
      return { value: min > 0 ? min : null, unit: 'min' };
    }
  case 'sans_ecran': {
      const r = await db.getFirstAsync<{ sec: number }>(
        `SELECT COALESCE(SUM(duration_sec), 0) AS sec FROM challenge_sessions
         WHERE type = 'no_screen' AND state = 'completed' AND user_confirmed = 1
           AND substr(COALESCE(ended_utc, started_utc), 1, 10) >= ?
           AND substr(COALESCE(ended_utc, started_utc), 1, 10) <= ?`,
        from,
        to,
      );
      const min = Math.floor(Number(r?.sec ?? 0) / 60);
      return { value: min > 0 ? min : null, unit: 'min' };
    }
    case 'personnel': {
      const r = await db.getFirstAsync<{ c: number }>(
        `SELECT COUNT(*) AS c FROM renewable_quest_instances
         WHERE category = 'personnel' AND status = 'claimed'
           AND substr(COALESCE(claimed_at, updated_at), 1, 10) BETWEEN ? AND ?`,
        from,
        to,
      );
      const c = Number(r?.c ?? 0);
      return { value: c > 0 ? c : null, unit: 'count' };
    }
    default:
      return { value: null, unit: 'count' };
  }
}

export async function getPornMonthDayVisuals(
  db: Db,
  year: number,
  month: number,
  opts: BilanOpts = {},
): Promise<BilanMonthDay[]> {
  const ctx = await resolveToday(db, opts);
  const days = datesInMonth(year, month);
  const relapses = await db.getAllAsync<{ ended_at: string }>(
    `SELECT ended_at FROM porn_main_sessions WHERE status = 'closed' AND end_reason = 'relapsed' AND ended_at IS NOT NULL`,
  );
  const relapseDates = new Set(
    relapses.map((r) => alcoholLogicalDate(new Date(r.ended_at), ctx.timeZone, ctx.dayStartHour)),
  );
  const successDates = new Set<string>();
  const closed = await db.getAllAsync<{ started_at: string; ended_at: string | null; end_reason: string | null }>(
    `SELECT started_at, ended_at, end_reason FROM porn_main_sessions WHERE status = 'closed'`,
  );
  for (const s of closed) {
    if (s.end_reason === 'relapsed') continue;
    const endAnchor = s.ended_at ?? s.started_at;
    const d = alcoholLogicalDate(new Date(endAnchor), ctx.timeZone, ctx.dayStartHour);
    if (days.includes(d)) successDates.add(d);
  }
  return days.map((localDate) => {
    if (localDate > ctx.today) return { localDate, visual: 'future' as BilanDayVisual };
    if (relapseDates.has(localDate)) return { localDate, visual: 'fail' as BilanDayVisual };
    if (successDates.has(localDate)) return { localDate, visual: 'success' as BilanDayVisual };
    return { localDate, visual: 'unknown' as BilanDayVisual };
  });
}

export async function getPornCategoryKpis(
  db: Db,
  period: BilanPeriod,
  anchorDate: string,
  opts: BilanOpts = {},
): Promise<BilanKpiLine[]> {
  const ctx = await resolveToday(db, opts);
  const range = periodRange(period, anchorDate, ctx.today);
  const from = range[0];
  const to = range[range.length - 1];
  const record = await pornMainRepo.bestClosedDurationSec(db, null);
  const closed = await db.getFirstAsync<{ c: number }>(
    `SELECT COUNT(*) AS c FROM porn_main_sessions WHERE status = 'closed'
       AND substr(started_at, 1, 10) BETWEEN ? AND ?`,
    from,
    to,
  );
  const relapses = await db.getFirstAsync<{ c: number }>(
    `SELECT COUNT(*) AS c FROM porn_main_sessions WHERE status = 'closed' AND end_reason = 'relapsed'
       AND substr(COALESCE(ended_at, started_at), 1, 10) BETWEEN ? AND ?`,
    from,
    to,
  );
  return [
    { label: 'Record validé', value: record > 0 ? formatDuration(record) : '—' },
    { label: 'Sessions closes', value: String(closed?.c ?? 0) },
    { label: 'Rechutes déclarées', value: String(relapses?.c ?? 0) },
  ];
}

export function diversActivityTitleFr(activityId: string): string {
  return DIVERS_ACTIVITY_BY_ID[activityId]?.title ?? 'Activité Divers';
}

function formatDuration(sec: number): string {
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  if (h > 0) return `${h} h ${m} min`;
  return `${m} min`;
}

export { bilanPeriodAnchor, formatYearMonth, parseYearMonth };