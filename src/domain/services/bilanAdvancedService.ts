import type { Db } from '../../data/db/client';
import type { HabitCategoryId } from '../models/types';
import { DAILY_HABIT_NAV_CATEGORIES, HABIT_CATEGORIES, HABIT_CATEGORY_BY_ID } from '../../data/content/habitCategories';
import * as prochesRepo from '../../data/db/repositories/prochesRepo';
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
import { alcoholLogicalDate, formatGrams } from '../rules/alcohol';
import {
  sessionOverlapSecInLogicalWindow,
  utcWindowForLogicalDateRange,
} from '../rules/bilanLogicalSession';
import { datesInMonth, formatYearMonth, parseYearMonth } from '../rules/bilanCalendar';
import type { BilanDayVisual, BilanMonthDay } from './bilanAnalyticsService';
import {
  resolveBilanRange,
  previousBilanRange,
  countActiveDaysBetween,
  ledgerPeriodBreakdown,
  countCompletedRoutinesBetween,
  formatCountDelta,
} from './bilanPeriodService';

export type BilanViewTab = 'overview' | 'calendar' | 'category';

/** Filtre Bilan : catégories habitudes (pornographie incluse dans les 7). */
export type BilanCategoryFilter = HabitCategoryId | null;

/** Compatibilité libellés pornographie (distinct de personnel). */
export const BILAN_EXTRA_CATEGORIES = {
  porn: HABIT_CATEGORY_BY_ID.porn,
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

/** Identifiants stables pour l’évolution (une métrique = une unité, pas de bascule km/min). */
export type BilanEvolutionMetricId =
  | 'real_actions'
  | 'vape_abstinence_min'
  | 'alcool_grams'
  | 'alcool_abstinence_min'
  | 'sport_minutes'
  | 'sport_walk_km'
  | 'proches_calls'
  | 'sans_ecran_min'
  | 'divers_completions'
  | 'personnel_claimed'
  | 'porn_abstinence_min';

export const BILAN_EVOLUTION_METRIC_LABELS: Record<BilanEvolutionMetricId, string> = {
  real_actions: 'Actions réelles',
  vape_abstinence_min: 'Record vape (min)',
  alcool_grams: 'Alcool pur (g)',
  alcool_abstinence_min: 'Abstinence alcool (min)',
  sport_minutes: 'Minutes sport',
  sport_walk_km: 'Marche (km)',
  proches_calls: 'Appels proches',
  sans_ecran_min: 'Sans écran (min)',
  divers_completions: 'Activités divers',
  personnel_claimed: 'Quêtes personnel',
  porn_abstinence_min: 'Abstinence porn (min)',
};

export const BILAN_CATEGORY_EVOLUTION_METRICS: Record<
  Exclude<BilanCategoryFilter, null>,
  readonly BilanEvolutionMetricId[]
> = {
  vape: ['vape_abstinence_min'],
  alcool: ['alcool_grams', 'alcool_abstinence_min'],
  sport: ['sport_minutes', 'sport_walk_km'],
  proches: ['proches_calls'],
  personnel: ['personnel_claimed'],
  sans_ecran: ['sans_ecran_min'],
  divers: ['divers_completions'],
  porn: ['porn_abstinence_min'],
};

export function defaultEvolutionMetric(category: BilanCategoryFilter): BilanEvolutionMetricId {
  if (category == null) return 'real_actions';
  return BILAN_CATEGORY_EVOLUTION_METRICS[category][0]!;
}

export interface BilanPeriodCategoryKpi {
  categoryId: HabitCategoryId;
  label: string;
  color: string;
  metricLabel: string;
  value: string;
  secondaryMetricLabel?: string;
  secondaryValue?: string;
}

export interface BilanPersonnelPeriodKpi {
  label: string;
  value: string;
}

export async function resolveToday(db: Db, opts: BilanOpts = {}) {
  const profile = await profileRepo.getProfile(db);
  const now = opts.now ?? new Date();
  const timeZone = opts.timeZone ?? profile?.timezone ?? undefined;
  const dayStartHour = opts.dayStartHour ?? profile?.dayStartHour ?? 4;
  const today = alcoholLogicalDate(now, timeZone, dayStartHour);
  return { now, timeZone, dayStartHour, today };
}

type BilanResolvedCtx = Awaited<ReturnType<typeof resolveToday>>;

/** Record période : durée entière uniquement si la clôture tombe dans le jour logique [from..to]. */
async function maxSessionDurationInLogicalWindow(
  db: Db,
  table: 'alcohol_abstinence_sessions' | 'vape_main_sessions' | 'porn_main_sessions',
  from: string,
  to: string,
  ctx: BilanResolvedCtx,
): Promise<number> {
  const { startIso, endIso } = utcWindowForLogicalDateRange(from, to, ctx.timeZone, ctx.dayStartHour);
  const rows = await db.getAllAsync<{ duration_sec: number; ended_at: string }>(
    `SELECT duration_sec, ended_at FROM ${table}
     WHERE status = 'closed' AND duration_sec IS NOT NULL AND ended_at IS NOT NULL
       AND started_at < ? AND ended_at >= ?`,
    endIso,
    startIso,
  );
  let best = 0;
  for (const row of rows) {
    const endDay = alcoholLogicalDate(new Date(row.ended_at), ctx.timeZone, ctx.dayStartHour);
    if (endDay < from || endDay > to) continue;
    best = Math.max(best, Number(row.duration_sec));
  }
  return best;
}

export async function sumScreenFreeOverlapSecInLogicalWindow(
  db: Db,
  from: string,
  to: string,
  ctx: BilanResolvedCtx,
): Promise<number> {
  const { startIso, endIso } = utcWindowForLogicalDateRange(from, to, ctx.timeZone, ctx.dayStartHour);
  const rows = await db.getAllAsync<{ started_utc: string; ended_utc: string }>(
    `SELECT started_utc, ended_utc FROM challenge_sessions
     WHERE type = 'no_screen' AND state = 'completed' AND user_confirmed = 1
       AND started_utc < ? AND COALESCE(ended_utc, started_utc) >= ?`,
    endIso,
    startIso,
  );
  let total = 0;
  for (const row of rows) {
    const end = row.ended_utc ?? row.started_utc;
    total += sessionOverlapSecInLogicalWindow(row.started_utc, end, from, to, ctx.timeZone, ctx.dayStartHour);
  }
  return total;
}

async function sumAbstinenceOverlapSecInLogicalWindow(
  db: Db,
  table: 'alcohol_abstinence_sessions' | 'vape_main_sessions' | 'porn_main_sessions',
  from: string,
  to: string,
  ctx: BilanResolvedCtx,
): Promise<number> {
  const { startIso, endIso } = utcWindowForLogicalDateRange(from, to, ctx.timeZone, ctx.dayStartHour);
  const rows = await db.getAllAsync<{ started_at: string; ended_at: string }>(
    `SELECT started_at, ended_at FROM ${table}
     WHERE status = 'closed' AND duration_sec IS NOT NULL AND ended_at IS NOT NULL
       AND started_at < ? AND ended_at >= ?`,
    endIso,
    startIso,
  );
  let total = 0;
  for (const row of rows) {
    total += sessionOverlapSecInLogicalWindow(
      row.started_at,
      row.ended_at,
      from,
      to,
      ctx.timeZone,
      ctx.dayStartHour,
    );
  }
  return total;
}

/** Grammes à une décimale pour évolution (aligné `formatGrams` des tuiles bilan). */
export function evolutionGramsFromMg(mg: number): number | null {
  if (mg <= 0) return null;
  return Math.round(mg / 100) / 10;
}

export async function countPersonalQuestCompletionsInPeriod(db: Db, from: string, to: string): Promise<number> {
  const r = await db.getFirstAsync<{ c: number }>(
    `SELECT COUNT(*) AS c FROM personal_quest_history
     WHERE completed_at IS NOT NULL AND substr(completed_at, 1, 10) >= ? AND substr(completed_at, 1, 10) <= ?`,
    from,
    to,
  );
  return Number(r?.c ?? 0);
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
  const personalQuests = await countPersonalQuestCompletionsInPeriod(db, from, to);
  const actions = await countRealActionProofsInPeriod(db, from, to);
  const vapeRecord = await vapeMainRepo.bestClosedDurationSec(db, null);
  const pornRecord = await pornMainRepo.bestClosedDurationSec(db, null);
  const screenBest = await challengeSessionRepo.bestValidatedMinutes(db, 'no_screen');
  return [
    { label: 'Quêtes accomplies', value: String(quests) },
    { label: 'Quêtes perso réussies', value: String(personalQuests) },
    { label: 'Actions réelles', value: String(actions) },
    { label: 'Record vape', value: vapeRecord > 0 ? formatDuration(vapeRecord) : '—' },
    { label: 'Record pornographie', value: pornRecord > 0 ? formatDuration(pornRecord) : '—' },
    { label: 'Record sans écran', value: screenBest != null ? `${screenBest} min` : '—' },
  ];
}

export interface BilanLifestyleOverviewLine extends BilanOverviewLine {
  compareNote?: string;
}

/** Vue d’ensemble M5 : période, comparaison N-1, étoiles depuis le registre. */
export async function getBilanLifestyleOverview(
  db: Db,
  period: BilanPeriod,
  anchorDate: string,
  opts: BilanOpts = {},
): Promise<{ periodLabel: string; lines: BilanLifestyleOverviewLine[] }> {
  const range = await resolveBilanRange(db, period, anchorDate, opts);
  const prev = previousBilanRange(range);
  const from = range.from;
  const to = range.to;

  const actions = await countRealActionProofsInPeriod(db, from, to);
  const activeDays = await countActiveDaysBetween(db, from, to);
  const ledger = await ledgerPeriodBreakdown(db, from, to);
  const personalQuests = await countPersonalQuestCompletionsInPeriod(db, from, to);
  const boardQuests = await countQuestsClaimedInPeriod(db, from, to);
  const routines = await countCompletedRoutinesBetween(db, from, to);

  let prevActions = 0;
  let prevActive = 0;
  let prevStarsNet = 0;
  let prevRoutines = 0;
  if (prev) {
    prevActions = await countRealActionProofsInPeriod(db, prev.from, prev.to);
    prevActive = await countActiveDaysBetween(db, prev.from, prev.to);
    prevStarsNet = (await ledgerPeriodBreakdown(db, prev.from, prev.to)).net;
    prevRoutines = await countCompletedRoutinesBetween(db, prev.from, prev.to);
  }

  const starsLine =
    ledger.net !== 0
      ? `★ ${ledger.net} (actions ${ledger.fromActivities}${
          ledger.fromAchievements > 0 ? ` · succès ${ledger.fromAchievements}` : ''
        }${ledger.corrections < 0 ? ` · corrections ${ledger.corrections}` : ''})`
      : ledger.fromActivities === 0 && ledger.fromAchievements === 0
        ? 'Aucune étoile sur la période'
        : '0';

  const objectivesDone = personalQuests + boardQuests;

  const lines: BilanLifestyleOverviewLine[] = [
    {
      label: 'Activités enregistrées',
      value: actions > 0 ? String(actions) : actions === 0 && prevActions === 0 ? 'Aucune' : '0',
      compareNote: formatCountDelta(actions, prevActions) ?? undefined,
    },
    {
      label: 'Jours actifs',
      value: activeDays > 0 ? String(activeDays) : activeDays === 0 ? 'Aucun jour actif' : '0',
      compareNote: formatCountDelta(activeDays, prevActive) ?? undefined,
    },
    {
      label: 'Étoiles (registre)',
      value: starsLine,
      compareNote: formatCountDelta(ledger.net, prevStarsNet) ?? undefined,
    },
    {
      label: 'Objectifs accomplis',
      value: objectivesDone > 0 ? String(objectivesDone) : '—',
    },
    {
      label: 'Routines terminées',
      value: routines > 0 ? String(routines) : routines === 0 ? 'Aucune' : '0',
      compareNote: formatCountDelta(routines, prevRoutines) ?? undefined,
    },
  ];

  return { periodLabel: range.label, lines };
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
    const periodBest = await bestVapeDurationBetween(db, from, to, ctx);
    out.push({ label: 'Meilleure période vape', value: periodBest > 0 ? formatDuration(periodBest) : '—', scope: 'periode' });
  }
  if (category == null || category === 'porn') {
    const hist = await pornMainRepo.bestClosedDurationSec(db, null);
    out.push({ label: 'Record abstinence pornographie', value: hist > 0 ? formatDuration(hist) : '—', scope: 'historique' });
    const periodBest = await bestPornDurationBetween(db, from, to, ctx);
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
    const periodBest = await bestAlcoholAbstinenceBetween(db, from, to, ctx);
    out.push({
      label: 'Meilleure période abstinence alcool',
      value: periodBest > 0 ? formatDuration(periodBest) : '—',
      scope: 'periode',
    });
  }

  return out;
}

async function bestAlcoholAbstinenceBetween(db: Db, from: string, to: string, ctx: BilanResolvedCtx): Promise<number> {
  return maxSessionDurationInLogicalWindow(db, 'alcohol_abstinence_sessions', from, to, ctx);
}

async function bestVapeDurationBetween(db: Db, from: string, to: string, ctx: BilanResolvedCtx): Promise<number> {
  return maxSessionDurationInLogicalWindow(db, 'vape_main_sessions', from, to, ctx);
}

async function bestPornDurationBetween(db: Db, from: string, to: string, ctx: BilanResolvedCtx): Promise<number> {
  return maxSessionDurationInLogicalWindow(db, 'porn_main_sessions', from, to, ctx);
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
  categoryId: HabitCategoryId,
  from: string,
  to: string,
  ctx: BilanResolvedCtx,
): Promise<number> {
  const { startIso, endIso } = utcWindowForLogicalDateRange(from, to, ctx.timeZone, ctx.dayStartHour);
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
        `SELECT COUNT(*) AS c FROM proches_calls WHERE status = 'active' AND local_date BETWEEN ? AND ?`,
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
        `SELECT COUNT(*) AS c FROM vape_main_sessions
         WHERE status = 'closed' AND started_at < ? AND COALESCE(ended_at, started_at) >= ?`,
        endIso,
        startIso,
      );
      return Number(r?.c ?? 0);
    }
    case 'porn': {
      const r = await db.getFirstAsync<{ c: number }>(
        `SELECT COUNT(*) AS c FROM porn_main_sessions
         WHERE status = 'closed' AND started_at < ? AND COALESCE(ended_at, started_at) >= ?`,
        endIso,
        startIso,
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
         WHERE status = 'closed' AND started_at < ? AND COALESCE(ended_at, started_at) >= ?`,
        endIso,
        startIso,
      );
      return Number(cons?.c ?? 0) + Number(abst?.c ?? 0);
    }
    case 'sans_ecran': {
      const r = await db.getFirstAsync<{ c: number }>(
        `SELECT COUNT(*) AS c FROM challenge_sessions
         WHERE type = 'no_screen' AND state = 'completed' AND user_confirmed = 1
           AND started_utc < ? AND COALESCE(ended_utc, started_utc) >= ?`,
        endIso,
        startIso,
      );
      return Number(r?.c ?? 0);
    }
    case 'personnel':
      return countPersonnelHabitEventsInPeriod(db, from, to);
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
      count: await countCategoryActivity(db, c.id, from, to, ctx),
    });
  }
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
  metricId: BilanEvolutionMetricId,
  period: BilanPeriod,
  anchorDate: string,
  opts: BilanOpts = {},
): Promise<ChartBucket[]> {
  const ctx = await resolveToday(db, opts);
  const dates = periodRange(period, anchorDate, ctx.today);
  const { groups } = chartBuckets(dates);
  const buckets: ChartBucket[] = [];
  for (const grp of groups) {
    const metric = await bucketMetricForEvolutionId(db, metricId, grp[0]!, grp[grp.length - 1]!, ctx);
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

export function evolutionSeriesUnit(
  buckets: ChartBucket[],
  metricId: BilanEvolutionMetricId,
): BilanChartUnit | null {
  const hit = buckets.find((b) => b.value != null && b.value > 0 && b.unit);
  if (hit?.unit) return hit.unit;
  if (metricId === 'sport_walk_km') return 'km';
  if (metricId === 'alcool_grams') return 'g';
  if (metricId === 'sport_minutes' || metricId === 'vape_abstinence_min' || metricId === 'alcool_abstinence_min' || metricId === 'sans_ecran_min' || metricId === 'porn_abstinence_min') {
    return 'min';
  }
  if (metricId === 'real_actions' || metricId === 'proches_calls' || metricId === 'divers_completions' || metricId === 'personnel_claimed') {
    return 'count';
  }
  return null;
}

async function bucketMetricForEvolutionId(
  db: Db,
  metricId: BilanEvolutionMetricId,
  from: string,
  to: string,
  ctx: BilanResolvedCtx,
): Promise<{ value: number | null; unit: BilanChartUnit }> {
  const { startIso, endIso } = utcWindowForLogicalDateRange(from, to, ctx.timeZone, ctx.dayStartHour);
  switch (metricId) {
    case 'real_actions': {
      const n = await countRealActionProofsInPeriod(db, from, to);
      return { value: n > 0 ? n : null, unit: 'count' };
    }
    case 'sport_minutes': {
      const min = await sumSportMinutesDeduped(db, from, to);
      return { value: min > 0 ? min : null, unit: 'min' };
    }
    case 'sport_walk_km': {
      const walkM = await sumWalkDistanceMDeduped(db, from, to);
      const km = walkM > 0 ? Math.round(walkM / 100) / 10 : null;
      return { value: km, unit: 'km' };
    }
    case 'alcool_grams': {
      const r = await db.getFirstAsync<{ mg: number }>(
        `SELECT COALESCE(SUM(alcohol_mg), 0) AS mg FROM alcohol_consumptions
         WHERE status = 'active' AND local_date BETWEEN ? AND ?`,
        from,
        to,
      );
      const mg = Number(r?.mg ?? 0);
      const grams = evolutionGramsFromMg(mg);
      if (grams != null) return { value: grams, unit: 'g' };
      const zeros = await db.getFirstAsync<{ c: number }>(
        `SELECT COUNT(*) AS c FROM alcohol_zero_days z
         WHERE z.revoked_at IS NULL AND z.local_date BETWEEN ? AND ?
           AND NOT EXISTS (
             SELECT 1 FROM alcohol_consumptions c
             WHERE c.status = 'active' AND c.local_date = z.local_date
           )`,
        from,
        to,
      );
      if (Number(zeros?.c ?? 0) > 0) return { value: 0, unit: 'g' };
      return { value: null, unit: 'g' };
    }
    case 'alcool_abstinence_min': {
      const abstSec = await sumAbstinenceOverlapSecInLogicalWindow(db, 'alcohol_abstinence_sessions', from, to, ctx);
      const min = Math.round(abstSec / 60);
      return { value: min > 0 ? min : null, unit: 'min' };
    }
    case 'proches_calls': {
      const r = await db.getFirstAsync<{ c: number }>(
        `SELECT COUNT(*) AS c FROM proches_calls WHERE status = 'active' AND local_date BETWEEN ? AND ?`,
        from,
        to,
      );
      const c = Number(r?.c ?? 0);
      return { value: c > 0 ? c : null, unit: 'count' };
    }
    case 'divers_completions': {
      const r = await db.getFirstAsync<{ c: number }>(
        `SELECT COUNT(*) AS c FROM divers_completions WHERE status = 'active' AND local_date BETWEEN ? AND ?`,
        from,
        to,
      );
      const c = Number(r?.c ?? 0);
      return { value: c > 0 ? c : null, unit: 'count' };
    }
    case 'vape_abstinence_min':
    case 'porn_abstinence_min': {
      const table = metricId === 'vape_abstinence_min' ? 'vape_main_sessions' : 'porn_main_sessions';
      const abstSec = await sumAbstinenceOverlapSecInLogicalWindow(db, table, from, to, ctx);
      const min = Math.round(abstSec / 60);
      return { value: min > 0 ? min : null, unit: 'min' };
    }
    case 'sans_ecran_min': {
      const abstSec = await sumScreenFreeOverlapSecInLogicalWindow(db, from, to, ctx);
      const min = Math.round(abstSec / 60);
      return { value: min > 0 ? min : null, unit: 'min' };
    }
    case 'personnel_claimed': {
      const c = await countPersonnelHabitEventsInPeriod(db, from, to);
      return { value: c > 0 ? c : null, unit: 'count' };
    }
    default:
      return { value: null, unit: 'count' };
  }
}

async function sumAlcoholMgBetween(db: Db, from: string, to: string): Promise<number> {
  const r = await db.getFirstAsync<{ mg: number }>(
    `SELECT COALESCE(SUM(alcohol_mg), 0) AS mg FROM alcohol_consumptions
     WHERE status = 'active' AND local_date BETWEEN ? AND ?`,
    from,
    to,
  );
  return Number(r?.mg ?? 0);
}

async function countAlcoholZeroDaysBetween(db: Db, from: string, to: string): Promise<number> {
  const r = await db.getFirstAsync<{ c: number }>(
    `SELECT COUNT(*) AS c FROM alcohol_zero_days WHERE revoked_at IS NULL AND local_date BETWEEN ? AND ?`,
    from,
    to,
  );
  return Number(r?.c ?? 0);
}

async function bestScreenValidatedMinutesBetween(db: Db, from: string, to: string): Promise<number> {
  const r = await db.getFirstAsync<{ best_sec: number | null }>(
    `SELECT MAX(COALESCE(user_confirmed_duration_sec, duration_sec)) AS best_sec FROM challenge_sessions
     WHERE type = 'no_screen' AND state = 'completed' AND user_confirmed = 1
       AND substr(COALESCE(ended_utc, started_utc), 1, 10) BETWEEN ? AND ?`,
    from,
    to,
  );
  const sec = Number(r?.best_sec ?? 0);
  return sec > 0 ? Math.floor(sec / 60) : 0;
}

const BILAN_OVERVIEW_CATEGORY_IDS = DAILY_HABIT_NAV_CATEGORIES.map((c) => c.id);

export async function getBilanPeriodOverviewKpis(
  db: Db,
  period: BilanPeriod,
  anchorDate: string,
  opts: BilanOpts = {},
): Promise<BilanPeriodCategoryKpi[]> {
  const ctx = await resolveToday(db, opts);
  const range = periodRange(period, anchorDate, ctx.today);
  const from = range[0];
  const to = range[range.length - 1];
  const out: BilanPeriodCategoryKpi[] = [];

  const vapeBest = await bestVapeDurationBetween(db, from, to, ctx);
  const vapeTotalSec = await sumAbstinenceOverlapSecInLogicalWindow(db, 'vape_main_sessions', from, to, ctx);
  out.push({
    categoryId: 'vape',
    label: HABIT_CATEGORY_BY_ID.vape.label,
    color: HABIT_CATEGORY_BY_ID.vape.color,
    metricLabel: 'Meilleure abstinence',
    value: vapeBest > 0 ? formatDuration(vapeBest) : '—',
    secondaryMetricLabel: 'Durée cumulée',
    secondaryValue: vapeTotalSec > 0 ? formatDuration(vapeTotalSec) : '—',
  });

  const alcoolMg = await sumAlcoholMgBetween(db, from, to);
  const alcoolZero = await countAlcoholZeroDaysBetween(db, from, to);
  out.push({
    categoryId: 'alcool',
    label: HABIT_CATEGORY_BY_ID.alcool.label,
    color: HABIT_CATEGORY_BY_ID.alcool.color,
    metricLabel: 'Alcool pur',
    value: alcoolMg > 0 ? formatGrams(alcoolMg) : '—',
    secondaryMetricLabel: 'Jours sans alcool',
    secondaryValue: alcoolZero > 0 ? String(alcoolZero) : '—',
  });

  const sportMin = await sumSportMinutesDeduped(db, from, to);
  const walkM = await sumWalkDistanceMDeduped(db, from, to);
  const walkKm =
    walkM > 0 ? `${(walkM / 1000).toLocaleString('fr-FR', { maximumFractionDigits: 2 })} km` : '—';
  out.push({
    categoryId: 'sport',
    label: HABIT_CATEGORY_BY_ID.sport.label,
    color: HABIT_CATEGORY_BY_ID.sport.color,
    metricLabel: 'Minutes (période)',
    value: sportMin > 0 ? `${sportMin} min` : '—',
    secondaryMetricLabel: 'Marche (période)',
    secondaryValue: walkKm,
  });

  const proches = await db.getFirstAsync<{ c: number }>(
    `SELECT COUNT(*) AS c FROM proches_calls WHERE status = 'active' AND local_date BETWEEN ? AND ?`,
    from,
    to,
  );
  const prochesContacts = await prochesRepo.distinctContactsCalledBetween(db, from, to);
  out.push({
    categoryId: 'proches',
    label: HABIT_CATEGORY_BY_ID.proches.label,
    color: HABIT_CATEGORY_BY_ID.proches.color,
    metricLabel: 'Appels',
    value: Number(proches?.c ?? 0) > 0 ? String(proches?.c) : '—',
    secondaryMetricLabel: 'Contacts distincts',
    secondaryValue: prochesContacts > 0 ? String(prochesContacts) : '—',
  });

  const screenSec = await sumScreenFreeOverlapSecInLogicalWindow(db, from, to, ctx);
  const screenMin = Math.floor(screenSec / 60);
  const screenBest = await bestScreenValidatedMinutesBetween(db, from, to);
  out.push({
    categoryId: 'sans_ecran',
    label: HABIT_CATEGORY_BY_ID.sans_ecran.label,
    color: HABIT_CATEGORY_BY_ID.sans_ecran.color,
    metricLabel: 'Temps validé',
    value: screenMin > 0 ? `${screenMin} min` : '—',
    secondaryMetricLabel: 'Meilleure session',
    secondaryValue: screenBest > 0 ? `${screenBest} min` : '—',
  });

  const pornBest = await bestPornDurationBetween(db, from, to, ctx);
  const pornTotalSec = await sumAbstinenceOverlapSecInLogicalWindow(db, 'porn_main_sessions', from, to, ctx);
  out.push({
    categoryId: 'porn',
    label: HABIT_CATEGORY_BY_ID.porn.label,
    color: HABIT_CATEGORY_BY_ID.porn.color,
    metricLabel: 'Meilleure abstinence',
    value: pornBest > 0 ? formatDuration(pornBest) : '—',
    secondaryMetricLabel: 'Durée cumulée',
    secondaryValue: pornTotalSec > 0 ? formatDuration(pornTotalSec) : '—',
  });

  const divers = await countCategoryActivity(db, 'divers', from, to, ctx);
  const diversDays = await db.getFirstAsync<{ c: number }>(
    `SELECT COUNT(DISTINCT local_date) AS c FROM divers_completions
     WHERE status = 'active' AND local_date BETWEEN ? AND ?`,
    from,
    to,
  );
  const diversDayCount = Number(diversDays?.c ?? 0);
  out.push({
    categoryId: 'divers',
    label: HABIT_CATEGORY_BY_ID.divers.label,
    color: HABIT_CATEGORY_BY_ID.divers.color,
    metricLabel: 'Journal',
    value: divers > 0 ? String(divers) : '—',
    secondaryMetricLabel: 'Jours actifs',
    secondaryValue: diversDayCount > 0 ? String(diversDayCount) : '—',
  });

  expectOverviewOrder(out);
  return out;
}

function expectOverviewOrder(lines: BilanPeriodCategoryKpi[]) {
  const ids = lines.map((l) => l.categoryId);
  if (ids.join() !== BILAN_OVERVIEW_CATEGORY_IDS.join()) {
    throw new Error(`Ordre KPI bilan inattendu: ${ids.join()}`);
  }
}

export async function getBilanPersonnelPeriodKpi(
  db: Db,
  period: BilanPeriod,
  anchorDate: string,
  opts: BilanOpts = {},
): Promise<BilanPersonnelPeriodKpi> {
  const ctx = await resolveToday(db, opts);
  const range = periodRange(period, anchorDate, ctx.today);
  const from = range[0];
  const to = range[range.length - 1];
  const c = await countPersonnelHabitEventsInPeriod(db, from, to);
  return {
    label: HABIT_CATEGORY_BY_ID.personnel.label,
    value: c > 0 ? `${c} suivi${c > 1 ? 's' : ''} enregistré${c > 1 ? 's' : ''}` : '—',
  };
}

async function countPersonnelHabitEventsInPeriod(db: Db, from: string, to: string): Promise<number> {
  const r = await db.getFirstAsync<{ c: number }>(
    `SELECT COUNT(*) AS c FROM tracking_events te
     INNER JOIN goal_definitions g ON g.id = te.goal_id
     WHERE g.category_id = 'personnel'
       AND te.local_date BETWEEN ? AND ?`,
    from,
    to,
  );
  return Number(r?.c ?? 0);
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