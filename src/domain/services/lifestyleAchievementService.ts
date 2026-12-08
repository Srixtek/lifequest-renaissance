import type { Db } from '../../data/db/client';
import type { SqlRunner } from '../../data/db/sqlRunner';
import {
  LIFESTYLE_ACHIEVEMENTS,
  LIFESTYLE_ACHIEVEMENT_CATALOG_VERSION,
  LIFESTYLE_ACHIEVEMENT_BY_ID,
} from '../../data/content/lifestyleAchievementsCatalog';
import { LIFESTYLE_PRODUCT } from '../../config/lifestyleProduct';
import * as achievementsRepo from '../../data/db/repositories/lifestyleAchievementsRepo';
import { getLifestylePointsTotal } from './lifestylePointsService';
import { nowIso } from '../rules/dates';

type Conn = Db | SqlRunner;

const BACKUP_EXPORT_FLAG = 'lifestyle_achievement_backup_exported';

export async function markBackupExportedForAchievements(db: Conn): Promise<void> {
  await db.runAsync(
    `INSERT INTO story_flags (key, value) VALUES (?, '1') ON CONFLICT(key) DO UPDATE SET value = excluded.value`,
    BACKUP_EXPORT_FLAG,
  );
}

async function countQuery(db: Conn, sql: string, ...params: (string | number | null)[]): Promise<number> {
  const row = await db.getFirstAsync<{ c: number }>(sql, ...params);
  return Number(row?.c ?? 0);
}

async function ruleSatisfied(db: Conn, rule: string): Promise<boolean> {
  if (rule.startsWith('flag:')) {
    const key = rule.slice('flag:'.length);
    const flagKey = key === 'backup_exported' ? BACKUP_EXPORT_FLAG : key;
    const row = await db.getFirstAsync<{ value: string }>(`SELECT value FROM story_flags WHERE key = ?`, flagKey);
    return row?.value === '1';
  }
  const m = /^([\w_]+)_ge:(\d+)$/.exec(rule);
  if (!m) return false;
  const [, metric, nStr] = m;
  const n = Number(nStr);
  switch (metric) {
    case 'sport_sessions':
      return (await countQuery(db, `SELECT COUNT(*) AS c FROM sport_sessions WHERE status != 'cancelled'`)) >= n;
    case 'sport_distance':
      return (await countQuery(db, `SELECT COUNT(*) AS c FROM sport_sessions WHERE distance_m IS NOT NULL AND distance_m > 0`)) >= n;
    case 'proches_calls':
      return (await countQuery(db, `SELECT COUNT(*) AS c FROM proches_calls`)) >= n;
    case 'divers_completions':
      return (await countQuery(db, `SELECT COUNT(*) AS c FROM divers_completions`)) >= n;
    case 'journal_entries':
      return (await countQuery(db, `SELECT COUNT(*) AS c FROM journal_entries`)) >= n;
    case 'daily_claims':
      return (
        (await countQuery(
          db,
          `SELECT COUNT(*) AS c FROM quest_evidence_claims c
           WHERE EXISTS (SELECT 1 FROM daily_quest_offers o WHERE o.instance_id = c.instance_id)`,
        )) >= n
      );
    case 'weekly_claims':
      return (
        (await countQuery(
          db,
          `SELECT COUNT(*) AS c FROM quest_evidence_claims c
           WHERE EXISTS (SELECT 1 FROM weekly_quest_offers o WHERE o.instance_id = c.instance_id)`,
        )) >= n
      );
    case 'personal_history':
      return (await countQuery(db, `SELECT COUNT(*) AS c FROM personal_quest_history`)) >= n;
    case 'renewable_history':
      return (await countQuery(db, `SELECT COUNT(*) AS c FROM renewable_quest_history`)) >= n;
    case 'active_goals':
      return (await countQuery(db, `SELECT COUNT(*) AS c FROM goal_definitions WHERE status = 'active'`)) >= n;
    case 'custom_goals':
      return (await countQuery(db, `SELECT COUNT(*) AS c FROM goal_definitions WHERE status = 'active' AND template_id IS NULL`)) >= n;
    case 'tracking_success_days':
      return (
        (await countQuery(
          db,
          `SELECT COUNT(DISTINCT local_date) AS c FROM tracking_events WHERE status = 'success'`,
        )) >= n
      );
    case 'ledger_positive':
      return (await countQuery(db, `SELECT COUNT(*) AS c FROM lifestyle_points_ledger WHERE amount > 0`)) >= n;
    case 'ledger_categories': {
      const row = await db.getFirstAsync<{ c: number }>(
        `SELECT COUNT(DISTINCT category) AS c FROM lifestyle_points_ledger WHERE amount > 0`,
      );
      return Number(row?.c ?? 0) >= n;
    }
    case 'points_total': {
      const total = await getLifestylePointsTotal(db);
      return total >= n;
    }
    case 'screen_success':
      return (
        (await countQuery(
          db,
          `SELECT COUNT(*) AS c FROM challenge_sessions
           WHERE type = 'no_screen' AND state = 'completed'
             AND COALESCE(user_confirmed_duration_sec, duration_sec) >= 900`,
        )) >= n
      );
    case 'coping_breath':
      return (await countQuery(db, `SELECT COUNT(*) AS c FROM coping_sessions WHERE kind = 'breathing' AND completed = 1`)) >= n;
    case 'alcohol_zero_days':
      return (await countQuery(db, `SELECT COUNT(*) AS c FROM alcohol_zero_days`)) >= n;
    default:
      return false;
  }
}

/** Débloque les succès éligibles — idempotent, sans points. */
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

export function achievementTitle(id: string): string {
  return LIFESTYLE_ACHIEVEMENT_BY_ID[id]?.title ?? id;
}