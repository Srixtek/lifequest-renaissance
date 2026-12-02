import type { Db } from '@/src/data/db/client';
import { aggregateByDate } from '@/src/data/db/repositories/alcoholRepo';
import * as profileRepo from '@/src/data/db/repositories/profileRepo';
import { alcoholLogicalDate } from '@/src/domain/rules/alcohol';
import { addDays } from '@/src/domain/rules/dates';
import type { BilanDayVisual } from '@/src/domain/services/bilanAnalyticsService';
import { SCREEN_SESSION_MIN_SEC } from '@/src/domain/services/realActionRewardPolicy';

type Conn = Db;

export async function diversMonthVisualsForDb(
  db: Conn,
  start: string,
  end: string,
): Promise<Record<string, BilanDayVisual>> {
  const rows = await db.getAllAsync<{ local_date: string; n: number }>(
    `SELECT local_date, COUNT(*) AS n FROM divers_completions
     WHERE status = 'active' AND local_date >= ? AND local_date <= ?
     GROUP BY local_date`,
    start,
    end,
  );
  const out: Record<string, BilanDayVisual> = {};
  for (const r of rows) out[r.local_date] = Number(r.n) > 0 ? 'success' : 'unknown';
  return out;
}

export async function alcoholMonthVisualsForDb(
  db: Conn,
  start: string,
  end: string,
): Promise<Record<string, BilanDayVisual>> {
  const rows = await aggregateByDate(db, start, end);
  const zeros = await db.getAllAsync<{ local_date: string }>(
    `SELECT local_date FROM alcohol_zero_days
     WHERE revoked_at IS NULL AND local_date >= ? AND local_date <= ?`,
    start,
    end,
  );
  const out: Record<string, BilanDayVisual> = {};
  for (const z of zeros) out[z.local_date] = 'observation';
  for (const r of rows) {
    out[r.localDate] = r.totalMg > 0 ? 'partial' : 'success';
  }
  return out;
}

export async function sportMonthVisualsForDb(
  db: Conn,
  start: string,
  end: string,
): Promise<Record<string, BilanDayVisual>> {
  const rows = await db.getAllAsync<{ local_date: string; achieved: number; free_count: number; failed: number }>(
    `SELECT local_date,
            SUM(CASE WHEN outcome = 'achieved' THEN 1 ELSE 0 END) AS achieved,
            SUM(CASE WHEN outcome = 'free' THEN 1 ELSE 0 END) AS free_count,
            SUM(CASE WHEN outcome = 'failed' THEN 1 ELSE 0 END) AS failed
     FROM sport_sessions
     WHERE status = 'active' AND local_date >= ? AND local_date <= ?
     GROUP BY local_date`,
    start,
    end,
  );
  const out: Record<string, BilanDayVisual> = {};
  for (const r of rows) {
    const achieved = Number(r.achieved);
    const freeCount = Number(r.free_count);
    const failed = Number(r.failed);
    const positive = achieved + freeCount;
    if (positive === 0 && failed > 0) out[r.local_date] = 'fail';
    else if (failed > 0) out[r.local_date] = 'partial';
    else if (positive > 0) out[r.local_date] = 'success';
  }
  return out;
}

async function abstinenceMonthVisualsForDb(
  db: Conn,
  table: 'vape_main_sessions' | 'porn_main_sessions',
  relapseReason: string,
  start: string,
  end: string,
  timeZone?: string,
  dayStartHour?: number,
): Promise<Record<string, BilanDayVisual>> {
  const profile = timeZone == null || dayStartHour == null ? await profileRepo.getProfile(db) : null;
  const tz = timeZone ?? profile?.timezone ?? undefined;
  const dsh = dayStartHour ?? profile?.dayStartHour ?? 4;
  const rows = await db.getAllAsync<{ ended_at: string | null; started_at: string; end_reason: string | null; status: string }>(
    `SELECT ended_at, started_at, end_reason, status FROM ${table} WHERE status IN ('closed', 'voided')`,
  );
  const out: Record<string, BilanDayVisual> = {};
  for (const s of rows) {
    if (s.status === 'voided') continue;
    const anchor = s.ended_at ?? s.started_at;
    const day = alcoholLogicalDate(new Date(anchor), tz, dsh);
    if (day < start || day > end) continue;
    if (s.end_reason === relapseReason) {
      out[day] = 'fail';
      continue;
    }
    if (s.status === 'closed') {
      const prev = out[day];
      if (prev !== 'fail') out[day] = 'success';
    }
  }
  return out;
}

export async function vapeMonthVisualsForDb(
  db: Conn,
  start: string,
  end: string,
): Promise<Record<string, BilanDayVisual>> {
  return abstinenceMonthVisualsForDb(db, 'vape_main_sessions', 'vaped', start, end);
}

export async function pornMonthVisualsForDb(
  db: Conn,
  start: string,
  end: string,
): Promise<Record<string, BilanDayVisual>> {
  return abstinenceMonthVisualsForDb(db, 'porn_main_sessions', 'relapsed', start, end);
}

export async function screenFreeMonthVisualsForDb(
  db: Conn,
  start: string,
  end: string,
  timeZone?: string,
  dayStartHour?: number,
): Promise<Record<string, BilanDayVisual>> {
  const profile = timeZone == null || dayStartHour == null ? await profileRepo.getProfile(db) : null;
  const tz = timeZone ?? profile?.timezone ?? undefined;
  const dsh = dayStartHour ?? profile?.dayStartHour ?? 4;
  const lo = addDays(start, -2);
  const hi = addDays(end, 2);
  const rows = await db.getAllAsync<{
    id: string;
    ended_utc: string;
    user_confirmed: number;
    duration_sec: number | null;
    state: string;
  }>(
    `SELECT id, ended_utc, user_confirmed, duration_sec, state FROM challenge_sessions
     WHERE type = 'no_screen' AND state IN ('completed', 'interrupted')
       AND ended_utc IS NOT NULL AND substr(ended_utc, 1, 10) >= ? AND substr(ended_utc, 1, 10) <= ?`,
    lo,
    hi,
  );
  const sorted = [...rows].sort((a, b) => a.ended_utc.localeCompare(b.ended_utc) || a.id.localeCompare(b.id));
  const out: Record<string, BilanDayVisual> = {};
  for (const r of sorted) {
    const day = alcoholLogicalDate(new Date(r.ended_utc), tz, dsh);
    if (day < start || day > end) continue;
    const dur = r.duration_sec ?? 0;
    const confirmed = r.state === 'completed' && r.user_confirmed === 1;
    const rewarded = confirmed && dur >= SCREEN_SESSION_MIN_SEC;
    const visual: BilanDayVisual = rewarded ? 'success' : 'partial';
    const prev = out[day];
    if (prev === 'success') continue;
    if (visual === 'success') out[day] = 'success';
    else if (prev == null) out[day] = 'partial';
  }
  return out;
}