import type { Db } from '../../data/db/client';
import type { SqlRunner } from '../../data/db/sqlRunner';
import { RENEWABLE_BY_ID, type RenewableQuestTemplate } from '../../data/content/renewableQuestTemplates';
import * as goalRepo from '../../data/db/repositories/goalRepo';
import * as sportRepo from '../../data/db/repositories/sportRepo';
import * as adaptiveRepo from '../../data/db/repositories/adaptiveChallengeRepo';
import * as challengeSessionRepo from '../../data/db/repositories/challengeSessionRepo';
import { categoryForGoal } from '../../data/content/habitCategories';
import type { HabitCategoryId } from '../models/types';
import { PORN_HABIT_CATEGORY, VAPE_HABIT_CATEGORY } from '../models/adaptiveChallenge';
import { informedOutcomesFromAttempts } from '../rules/adaptiveTier';
import type { DailyParams } from './dailyQuestEvidence';
import type { Ctx } from './dailyQuestService';

type Conn = Db | SqlRunner;

/** Variation max d'un objectif Sport proposé vs l'objectif courant (+10 %). */
export const SPORT_DAILY_GROWTH_CAP = 1.1;
/** Objectif un peu plus doux après échecs récents (-12 %). */
export const SPORT_DAILY_EASE_RATIO = 0.88;

const FORBIDDEN_TEMPLATE_IDS = new Set([
  'rnw_vape_delay',
  'rnw_declare_habit',
  'rnw_active_habit',
]);

/** Gabarits du jour par catégorie d'habitude active (jamais missions d'abstinence vape comptée ni masturbation imposée). */
export const HABIT_DAILY_TEMPLATE_IDS: Record<string, readonly string[]> = {
  vape: ['dq_vape_adaptive'],
  alcool: ['dq_alcohol_zero'],
  sport: ['dq_sport_pushups', 'dq_sport_walking'],
  proches: ['dq_proches_call'],
  sans_ecran: ['dq_screen_session'],
  divers: ['dq_divers_activity'],
  porn: ['dq_porn_adaptive'],
};

/** Toujours proposables même sans habitude liée (variété minimale du jour). */
export const ADAPTIVE_DAILY_BASE_IDS: readonly string[] = ['dq_proches_call', 'dq_divers_activity', 'rnw_breathe_calm'];

export type PerformanceBias = -1 | 0 | 1;

export function applySportDailyTarget(baseTarget: number, bias: PerformanceBias): number {
  if (baseTarget <= 0) return baseTarget;
  if (bias < 0) return Math.max(1, Math.floor(baseTarget * SPORT_DAILY_EASE_RATIO));
  if (bias > 0) return Math.min(Math.floor(baseTarget * SPORT_DAILY_GROWTH_CAP), Math.ceil(baseTarget * 1.05));
  return baseTarget;
}

async function activeHabitCategories(db: Conn): Promise<Set<HabitCategoryId>> {
  const goals = await goalRepo.listGoals(db, false);
  const out = new Set<HabitCategoryId>();
  for (const g of goals) {
    if (g.status !== 'active') continue;
    if (g.templateId === 'freq_regulation') continue;
    const cat = categoryForGoal(g);
    out.add(cat);
  }
  if (await goalRepo.findActiveByTemplateId(db, 'porn_abstinence')) {
    out.add('personnel');
  }
  return out;
}

async function sportBias(db: Conn, activityId: 'pushups' | 'walking'): Promise<PerformanceBias> {
  const rows = await sportRepo.listRecentSessions(db, { activityId, limit: 5, includeCancelled: false });
  const recent = rows.filter((s) => s.outcome === 'achieved' || s.outcome === 'failed');
  if (recent.length === 0) return 0;
  const failures = recent.filter((s) => s.outcome === 'failed').length;
  const successes = recent.filter((s) => s.outcome === 'achieved').length;
  if (failures >= 2) return -1;
  if (successes >= 2) return 1;
  return 0;
}

async function adaptiveBias(db: Conn, habitCategory: typeof VAPE_HABIT_CATEGORY | typeof PORN_HABIT_CATEGORY): Promise<PerformanceBias> {
  const attempts = await adaptiveRepo.listRecentAttempts(db, habitCategory, 8);
  const informed = informedOutcomesFromAttempts(attempts.map((a) => a.outcome));
  if (informed.length === 0) return 0;
  const last3 = informed.slice(0, 3);
  if (last3.length < 2) return 0;
  const failures = last3.filter((o) => o === 'failure').length;
  const successes = last3.filter((o) => o === 'success').length;
  if (failures >= 2) return -1;
  if (successes >= 2) return 1;
  return 0;
}

async function screenBias(db: Conn): Promise<PerformanceBias> {
  const rows = await challengeSessionRepo.listRecent(db, 'no_screen', 6);
  const informed: Array<'success' | 'failure'> = [];
  for (const r of rows) {
    if (r.state === 'completed' && r.userConfirmed) informed.push('success');
    else if (r.state === 'interrupted' || (r.state === 'completed' && !r.userConfirmed)) informed.push('failure');
  }
  const last3 = informed.slice(0, 3);
  if (last3.length < 2) return 0;
  if (last3.filter((o) => o === 'failure').length >= 2) return -1;
  if (last3.filter((o) => o === 'success').length >= 2) return 1;
  return 0;
}

export function habitKindOf(templateId: string): string {
  if (templateId.startsWith('dq_sport_')) return 'sport';
  if (templateId.startsWith('dq_vape_')) return 'vape';
  if (templateId.startsWith('dq_porn_')) return 'porn';
  if (templateId.startsWith('dq_alcohol_')) return 'alcool';
  if (templateId.startsWith('dq_screen_')) return 'sans_ecran';
  if (templateId === 'dq_proches_call') return 'proches';
  if (templateId === 'dq_divers_activity') return 'divers';
  if (templateId === 'rnw_breathe_calm') return 'breathing';
  return templateId;
}

export async function buildAdaptiveEligibleTemplates(
  db: Conn,
  _ctx: Ctx,
): Promise<Array<{ id: string; params: DailyParams; bias: PerformanceBias }>> {
  const active = await activeHabitCategories(db);
  const candidateIds = new Set<string>(ADAPTIVE_DAILY_BASE_IDS);
  const pornActive = (await goalRepo.findActiveByTemplateId(db, 'porn_abstinence')) != null;
  for (const [habitKey, ids] of Object.entries(HABIT_DAILY_TEMPLATE_IDS)) {
    if (habitKey === 'porn') {
      if (pornActive) ids.forEach((id) => candidateIds.add(id));
      continue;
    }
    if (active.has(habitKey as HabitCategoryId)) ids.forEach((id) => candidateIds.add(id));
  }

  const out: Array<{ id: string; params: DailyParams; bias: PerformanceBias }> = [];
  for (const sportId of HABIT_DAILY_TEMPLATE_IDS.sport ?? []) {
    const tmpl = RENEWABLE_BY_ID[sportId];
    if (tmpl?.activityId && (await sportRepo.getLatestGoalRow(db, tmpl.activityId))) {
      candidateIds.add(sportId);
    }
  }

  for (const id of candidateIds) {
    if (FORBIDDEN_TEMPLATE_IDS.has(id)) continue;
    const tmpl = RENEWABLE_BY_ID[id];
    if (!tmpl) continue;

    let bias: PerformanceBias = 0;
    const params: DailyParams = {};

    if (tmpl.proof === 'sport_session' && tmpl.activityId) {
      const goal = await sportRepo.getLatestGoalRow(db, tmpl.activityId);
      if (!goal || goal.targetValue == null) continue;
      bias = await sportBias(db, tmpl.activityId);
      const adaptedTarget = applySportDailyTarget(goal.targetValue, bias);
      params.activityId = tmpl.activityId;
      params.goalId = goal.id;
      params.goalMetric = goal.metric;
      params.goalTarget = adaptedTarget;
    }

    if (id === 'dq_vape_adaptive') bias = await adaptiveBias(db, VAPE_HABIT_CATEGORY);
    if (id === 'dq_porn_adaptive') bias = await adaptiveBias(db, PORN_HABIT_CATEGORY);
    if (id === 'dq_screen_session') {
      bias = await screenBias(db);
      const baseSec = tmpl.targetDurationSec ?? 1800;
      params.targetDurationSec = bias < 0 ? Math.floor(baseSec * SPORT_DAILY_EASE_RATIO) : bias > 0
        ? Math.min(Math.floor(baseSec * SPORT_DAILY_GROWTH_CAP), baseSec + 300)
        : baseSec;
    }

    params._adaptiveBias = bias;
    out.push({ id, params, bias });
  }
  return out;
}

export function sortAdaptiveCandidates<T extends { id: string; bias: PerformanceBias }>(
  ordered: T[],
  yesterdayIds: Set<string>,
  today: string,
  hashFn: (s: string) => number,
): T[] {
  return [...ordered].sort((a, b) => {
    const ya = yesterdayIds.has(a.id) ? 1 : 0;
    const yb = yesterdayIds.has(b.id) ? 1 : 0;
    if (ya !== yb) return ya - yb;
    const ba = a.bias < 0 ? -1 : a.bias > 0 ? 1 : 0;
    const bb = b.bias < 0 ? -1 : b.bias > 0 ? 1 : 0;
    if (ba !== bb) return ba - bb;
    return hashFn(`${today}:${a.id}`) - hashFn(`${today}:${b.id}`);
  });
}

export function pickAdaptiveInstruction(template: RenewableQuestTemplate, params: DailyParams, bias: PerformanceBias): string {
  let line = template.objective;
  if (bias < 0) line = `${line} (objectif un peu plus doux aujourd'hui.)`;
  if (bias > 0) line = `${line} (légère montée — reste dans ta zone de progrès.)`;
  if (template.proof === 'sport_session' && params.goalTarget != null && params.goalMetric) {
    const unit =
      params.goalMetric === 'reps'
        ? `${params.goalTarget} répétitions`
        : params.goalMetric === 'duration_sec'
          ? `${Math.round(params.goalTarget / 60)} min`
          : `${(params.goalTarget / 1000).toLocaleString('fr-FR')} km`;
    return `${line} Objectif du jour : ${unit}.`;
  }
  if (template.proof === 'inline_challenge' && params.targetDurationSec) {
    return `${line} Durée : ${Math.round(params.targetDurationSec / 60)} min.`;
  }
  return line;
}