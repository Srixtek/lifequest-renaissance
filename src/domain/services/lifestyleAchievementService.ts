import type { Db } from '../../data/db/client';
import type { SqlRunner } from '../../data/db/sqlRunner';
import { PERSONAL_QUEST_TEMPLATE_ID } from './personalQuestTemplates';
import {
  LIFESTYLE_ACHIEVEMENTS,
  LIFESTYLE_ACHIEVEMENT_CATALOG_VERSION,
  LIFESTYLE_ACHIEVEMENT_BY_ID,
  LIFESTYLE_ACHIEVEMENT_CATEGORY_LABELS,
  type LifestyleAchievementDef,
} from '../../data/content/lifestyleAchievementsCatalog';
import { LIFESTYLE_PRODUCT } from '../../config/lifestyleProduct';
import * as achievementsRepo from '../../data/db/repositories/lifestyleAchievementsRepo';
import { getLifestylePointsFromActivities } from './lifestylePointsService';
import { creditLifestyleAchievementStarInTx } from './lifestyleAchievementStarClaim';
import {
  lifestyleAchievementStarPointsForAchievement,
  LIFESTYLE_ACHIEVEMENT_STAR_SCALE_VERSION,
} from '../economy/lifestyleAchievementStarPolicy';
import { requestLifestylePointsSync } from './lifestylePointsUiSync';
import { nowIso } from '../rules/dates';
import * as vapeMainRepo from '../../data/db/repositories/vapeMainRepo';
import * as pornMainRepo from '../../data/db/repositories/pornMainRepo';

type Conn = Db | SqlRunner;

const BACKUP_EXPORT_FLAG = 'lifestyle_achievement_backup_exported';

const SPORT_VALID = `status = 'active'`;
const PROCHES_VALID = `status = 'active'`;
const ALCOHOL_ZERO_VALID = `revoked_at IS NULL`;

export async function markBackupExportedForAchievements(db: Conn): Promise<void> {
  await db.runAsync(
    `INSERT INTO story_flags (key, value) VALUES (?, '1') ON CONFLICT(key) DO UPDATE SET value = excluded.value`,
    BACKUP_EXPORT_FLAG,
  );
}

async function bestRoutineCompletionStreak(db: Conn): Promise<number> {
  const rows = await db.getAllAsync<{ routine_id: string; local_date: string }>(
    `SELECT routine_id, local_date FROM lifestyle_routine_runs
     WHERE status = 'completed' ORDER BY routine_id, local_date ASC`,
  );
  if (rows.length === 0) return 0;
  const byRoutine = new Map<string, string[]>();
  for (const r of rows) {
    const list = byRoutine.get(r.routine_id) ?? [];
    list.push(r.local_date);
    byRoutine.set(r.routine_id, list);
  }
  const addDays = (isoDate: string, delta: number): string => {
    const d = new Date(`${isoDate}T12:00:00.000Z`);
    d.setUTCDate(d.getUTCDate() + delta);
    return d.toISOString().slice(0, 10);
  };
  let best = 0;
  for (const dates of byRoutine.values()) {
    const unique = [...new Set(dates)].sort();
    let run = 0;
    let prev: string | null = null;
    for (const day of unique) {
      if (prev != null && addDays(prev, 1) === day) run += 1;
      else run = 1;
      if (run > best) best = run;
      prev = day;
    }
  }
  return best;
}

async function scalarNumber(db: Conn, sql: string, ...params: (string | number | null)[]): Promise<number> {
  const row = await db.getFirstAsync<{ v: number | null }>(sql, ...params);
  return Number(row?.v ?? 0);
}

export type AchievementProgress = {
  current: number;
  target: number;
  satisfied: boolean;
  label: string;
};

function parseGeRule(rule: string): { metric: string; target: number } | null {
  const m = /^([\w_]+)_ge:(\d+)$/.exec(rule);
  if (!m) return null;
  return { metric: m[1]!, target: Number(m[2]) };
}

async function metricValue(db: Conn, metric: string): Promise<number> {
  switch (metric) {
    case 'sport_sessions':
      return scalarNumber(db, `SELECT COUNT(*) AS v FROM sport_sessions WHERE ${SPORT_VALID}`);
    case 'sport_distance':
    case 'sport_walk_km':
      return scalarNumber(
        db,
        `SELECT COALESCE(SUM(distance_m), 0) / 1000.0 AS v FROM sport_sessions
         WHERE ${SPORT_VALID} AND activity_id = 'walking' AND distance_m IS NOT NULL AND distance_m > 0`,
      );
    case 'vape_best_abstinence_h': {
      const sec = await vapeMainRepo.bestClosedDurationSec(db, null);
      return sec > 0 ? Math.floor(sec / 3600) : 0;
    }
    case 'porn_best_abstinence_h': {
      const sec = await pornMainRepo.bestClosedDurationSec(db, null);
      return sec > 0 ? Math.floor(sec / 3600) : 0;
    }
    case 'proches_calls':
      return scalarNumber(db, `SELECT COUNT(*) AS v FROM proches_calls WHERE ${PROCHES_VALID}`);
    case 'divers_completions':
      return scalarNumber(db, `SELECT COUNT(*) AS v FROM divers_completions`);
    case 'journal_entries':
      return scalarNumber(db, `SELECT COUNT(*) AS v FROM journal_entries`);
    case 'daily_claims':
      return scalarNumber(
        db,
        `SELECT COUNT(*) AS v FROM quest_evidence_claims c
         WHERE EXISTS (SELECT 1 FROM daily_quest_offers o WHERE o.instance_id = c.instance_id)`,
      );
    case 'weekly_claims':
      return scalarNumber(
        db,
        `SELECT COUNT(*) AS v FROM quest_evidence_claims c
         WHERE EXISTS (SELECT 1 FROM weekly_quest_offers o WHERE o.instance_id = c.instance_id)`,
      );
    case 'personal_history':
      return scalarNumber(
        db,
        `SELECT COUNT(*) AS v FROM personal_quest_history WHERE completed_at IS NOT NULL`,
      );
    case 'renewable_history':
      return scalarNumber(
        db,
        `SELECT COUNT(*) AS v FROM renewable_quest_history WHERE template_id != ?`,
        PERSONAL_QUEST_TEMPLATE_ID,
      );
    case 'active_goals':
      return scalarNumber(db, `SELECT COUNT(*) AS v FROM goal_definitions WHERE status = 'active'`);
    case 'custom_goals':
      return scalarNumber(db, `SELECT COUNT(*) AS v FROM goal_definitions WHERE status = 'active' AND template_id IS NULL`);
    case 'tracking_success_days':
      return scalarNumber(
        db,
        `SELECT COUNT(DISTINCT local_date) AS v FROM tracking_events WHERE status = 'success'`,
      );
    case 'ledger_positive':
      return scalarNumber(
        db,
        `SELECT COUNT(*) AS v FROM (
           SELECT evidence_key FROM lifestyle_points_ledger
           WHERE evidence_key IS NULL OR evidence_key NOT LIKE 'lifestyle-achievement:%'
           GROUP BY evidence_key HAVING SUM(amount) > 0
         )`,
      );
    case 'ledger_categories':
      return scalarNumber(
        db,
        `SELECT COUNT(*) AS v FROM (
           SELECT category FROM lifestyle_points_ledger
           WHERE evidence_key IS NULL OR evidence_key NOT LIKE 'lifestyle-achievement:%'
           GROUP BY category HAVING SUM(amount) > 0
         )`,
      );
    case 'vape_abstinence_voluntary':
      return scalarNumber(
        db,
        `SELECT COUNT(*) AS v FROM vape_main_sessions WHERE status = 'closed' AND end_reason = 'voluntary'`,
      );
    case 'porn_abstinence_voluntary':
      return scalarNumber(
        db,
        `SELECT COUNT(*) AS v FROM porn_main_sessions WHERE status = 'closed' AND end_reason = 'voluntary'`,
      );
    case 'points_total':
      return getLifestylePointsFromActivities(db);
    case 'screen_success':
      return scalarNumber(
        db,
        `SELECT COUNT(*) AS v FROM challenge_sessions
         WHERE type = 'no_screen' AND state = 'completed'
           AND COALESCE(user_confirmed_duration_sec, duration_sec) >= 900`,
      );
    case 'coping_breath':
      return scalarNumber(
        db,
        `SELECT COUNT(*) AS v FROM coping_sessions WHERE kind = 'breathing' AND completed = 1`,
      );
    case 'alcohol_zero_days':
      return scalarNumber(db, `SELECT COUNT(*) AS v FROM alcohol_zero_days WHERE ${ALCOHOL_ZERO_VALID}`);
    case 'routine_completions':
      return scalarNumber(
        db,
        `SELECT COUNT(*) AS v FROM lifestyle_routine_runs WHERE status = 'completed'`,
      );
    case 'routine_active':
      return scalarNumber(db, `SELECT COUNT(*) AS v FROM lifestyle_routines WHERE status = 'active'`);
    case 'routine_streak_best':
      return bestRoutineCompletionStreak(db);
    default:
      return 0;
  }
}

export function achievementConditionLabel(def: LifestyleAchievementDef): string {
  const parsed = parseGeRule(def.rule);
  if (parsed) {
    const unit =
      parsed.metric === 'sport_distance'
        ? ' km'
        : parsed.metric === 'points_total'
          ? ' pts'
          : '';
    return `${parsed.target}${unit}`;
  }
  if (def.rule.startsWith('flag:')) return def.blurb;
  return def.rule;
}

export async function getAchievementProgress(db: Conn, def: LifestyleAchievementDef): Promise<AchievementProgress> {
  if (def.rule.startsWith('flag:')) {
    const key = def.rule.slice('flag:'.length);
    const flagKey = key === 'backup_exported' ? BACKUP_EXPORT_FLAG : key;
    const row = await db.getFirstAsync<{ value: string }>(`SELECT value FROM story_flags WHERE key = ?`, flagKey);
    const on = row?.value === '1';
    return { current: on ? 1 : 0, target: 1, satisfied: on, label: def.blurb };
  }
  const parsed = parseGeRule(def.rule);
  if (!parsed) {
    return { current: 0, target: 1, satisfied: false, label: def.rule };
  }
  const currentRaw = await metricValue(db, parsed.metric);
  const current =
    parsed.metric === 'sport_distance' ? Math.floor(currentRaw * 10) / 10 : Math.floor(currentRaw);
  const satisfied = currentRaw >= parsed.target;
  let label = `${current} / ${parsed.target}`;
  if (parsed.metric === 'sport_distance') label += ' km';
  if (parsed.metric === 'points_total') label += ' pts';
  return { current, target: parsed.target, satisfied, label };
}

async function ruleSatisfied(db: Conn, rule: string): Promise<boolean> {
  if (rule.startsWith('flag:')) {
    const key = rule.slice('flag:'.length);
    const flagKey = key === 'backup_exported' ? BACKUP_EXPORT_FLAG : key;
    const row = await db.getFirstAsync<{ value: string }>(`SELECT value FROM story_flags WHERE key = ?`, flagKey);
    return row?.value === '1';
  }
  const parsed = parseGeRule(rule);
  if (!parsed) return false;
  const v = await metricValue(db, parsed.metric);
  return v >= parsed.target;
}

/** Débloque les succès éligibles — idempotent, sans points. */
function familyIdForDef(def: LifestyleAchievementDef): string {
  const parsed = parseGeRule(def.rule);
  if (parsed) return `${def.category}:${parsed.metric}`;
  if (def.rule.startsWith('flag:')) return `flag:${def.rule.slice('flag:'.length)}`;
  return `solo:${def.id}`;
}

function tierOrder(def: LifestyleAchievementDef): number {
  const parsed = parseGeRule(def.rule);
  return parsed?.target ?? 0;
}

function stripLeadingTierNumber(title: string): string {
  return title.replace(/^\d+\s*/, '').trim();
}

/** Libellé famille distinct (évite répétition de la catégorie sur chaque carte). */
function familyLabelFromTiers(tiers: readonly LifestyleAchievementDef[]): string {
  if (tiers.length === 1) return tiers[0]!.title;
  const titles = tiers.map((t) => stripLeadingTierNumber(t.title));
  const first = titles[0]!;
  let end = first.length;
  for (const t of titles.slice(1)) {
    let i = 0;
    while (i < end && i < t.length && first[i] === t[i]) i += 1;
    end = i;
  }
  let prefix = first.slice(0, end).replace(/[\s—–-]+$/, '').trim();
  if (prefix.length >= 6) return prefix;
  const def = tiers[0]!;
  const parsed = parseGeRule(def.rule);
  const cat = LIFESTYLE_ACHIEVEMENT_CATEGORY_LABELS[def.category];
  if (parsed?.metric) {
    const human = parsed.metric.replace(/_/g, ' ');
    return `${cat} · ${human}`;
  }
  return first;
}

export function tierTitleInFamily(def: LifestyleAchievementDef, familyLabel: string): string {
  const bare = stripLeadingTierNumber(def.title);
  if (bare.length <= familyLabel.length + 2) return def.title;
  if (bare.toLowerCase().startsWith(familyLabel.toLowerCase())) {
    const rest = bare.slice(familyLabel.length).replace(/^[\s—–:·]+/, '').trim();
    return rest ? `Palier ${tierOrder(def)}${rest ? ` · ${rest}` : ''}` : `Palier ${tierOrder(def)}`;
  }
  return def.title;
}

export type LifestyleAchievementFamily = {
  familyId: string;
  label: string;
  category: LifestyleAchievementDef['category'];
  tiers: readonly LifestyleAchievementDef[];
};

export function listLifestyleAchievementFamilies(): LifestyleAchievementFamily[] {
  const byFamily = new Map<string, LifestyleAchievementDef[]>();
  for (const def of LIFESTYLE_ACHIEVEMENTS) {
    const fid = familyIdForDef(def);
    const list = byFamily.get(fid) ?? [];
    list.push(def);
    byFamily.set(fid, list);
  }
  const families: LifestyleAchievementFamily[] = [];
  for (const [familyId, tiers] of byFamily) {
    const sorted = [...tiers].sort((a, b) => tierOrder(a) - tierOrder(b));
    families.push({
      familyId,
      label: familyLabelFromTiers(sorted),
      category: sorted[0]!.category,
      tiers: sorted,
    });
  }
  const labelCounts = new Map<string, number>();
  for (const f of families) {
    labelCounts.set(f.label, (labelCounts.get(f.label) ?? 0) + 1);
  }
  for (const f of families) {
    if ((labelCounts.get(f.label) ?? 0) <= 1) continue;
    const tail = f.familyId.includes(':') ? f.familyId.split(':').slice(1).join(' · ') : f.familyId;
    f.label = `${f.label} · ${tail.replace(/_/g, ' ')}`;
  }
  families.sort((a, b) => a.label.localeCompare(b.label, 'fr'));
  return families;
}

export function achievementStarTierIndex(achievementId: string): number {
  const def = LIFESTYLE_ACHIEVEMENT_BY_ID[achievementId];
  if (!def) return 0;
  const family = listLifestyleAchievementFamilies().find((f) => f.tiers.some((t) => t.id === achievementId));
  if (!family) return 0;
  return family.tiers.findIndex((t) => t.id === achievementId);
}

export async function claimLifestyleAchievementStars(db: Db, achievementId: string): Promise<boolean> {
  if (!LIFESTYLE_PRODUCT) return false;
  if (!LIFESTYLE_ACHIEVEMENT_BY_ID[achievementId]) return false;
  const starPoints = lifestyleAchievementStarPointsForAchievement(achievementId);
  let claimed = false;
  await db.withExclusiveTransactionAsync(async (tx) => {
    const row = await tx.getFirstAsync<{ stars_claimed_at: string | null }>(
      `SELECT stars_claimed_at FROM lifestyle_achievement_unlocks WHERE achievement_id = ?`,
      achievementId,
    );
    if (!row) return;
    if (row.stars_claimed_at) return;
    const at = nowIso();
    if (starPoints > 0) {
      const credited = await creditLifestyleAchievementStarInTx(tx, {
        achievementId,
        amount: starPoints,
        scaleVersion: LIFESTYLE_ACHIEVEMENT_STAR_SCALE_VERSION,
        occurredAt: at,
        createdAt: at,
      });
      if (credited <= 0) {
        const dup = await tx.getFirstAsync<{ id: string }>(
          `SELECT id FROM lifestyle_points_ledger WHERE idempotency_key = ?`,
          `lifestyle-points:achievement-star:${achievementId}`,
        );
        if (!dup) return;
      }
    }
    const ok = await achievementsRepo.claimAchievementStars(tx, achievementId, at);
    if (!ok) throw new Error('Échec réclamation étoile succès');
    claimed = true;
  });
  if (claimed) requestLifestylePointsSync();
  return claimed;
}

export async function evaluateLifestyleAchievements(db: Conn): Promise<string[]> {
  if (!LIFESTYLE_PRODUCT) return [];
  const unlocked: string[] = [];
  const at = nowIso();
  for (const def of LIFESTYLE_ACHIEVEMENTS) {
    if (await achievementsRepo.hasUnlock(db, def.id)) continue;
    if (!(await ruleSatisfied(db, def.rule))) continue;
    const inserted = await achievementsRepo.insertUnlock(db, def.id, LIFESTYLE_ACHIEVEMENT_CATALOG_VERSION, at);
    if (inserted) unlocked.push(def.id);
  }
  return unlocked;
}

export async function listUpcomingAchievements(db: Conn, limit = 5): Promise<
  Array<{ def: LifestyleAchievementDef; progress: AchievementProgress }>
> {
  if (!LIFESTYLE_PRODUCT) return [];
  const out: Array<{ def: LifestyleAchievementDef; progress: AchievementProgress }> = [];
  for (const def of LIFESTYLE_ACHIEVEMENTS) {
    if (await achievementsRepo.hasUnlock(db, def.id)) continue;
    const progress = await getAchievementProgress(db, def);
    if (progress.satisfied) continue;
    out.push({ def, progress });
    if (out.length >= limit * 3) break;
  }
  out.sort((a, b) => {
    const ra = a.progress.current / Math.max(1, a.progress.target);
    const rb = b.progress.current / Math.max(1, b.progress.target);
    return rb - ra;
  });
  return out.slice(0, limit);
}

export function achievementTitle(id: string): string {
  return LIFESTYLE_ACHIEVEMENT_BY_ID[id]?.title ?? id;
}

/** Succès dont l’ancienne règle était trop permissive (pas de révocation auto — documenté en LOT 0A). */
export const LIFESTYLE_ACHIEVEMENT_RULE_FIXES_V4 = [
  'sport_sessions',
  'sport_distance',
  'proches_calls',
  'alcohol_zero_days',
  'ledger_positive',
  'ledger_categories',
] as const;