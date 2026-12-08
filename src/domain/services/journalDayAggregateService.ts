import type { Db } from '../../data/db/client';
import * as lifestylePointsRepo from '../../data/db/repositories/lifestylePointsRepo';
import * as achievementsRepo from '../../data/db/repositories/lifestyleAchievementsRepo';
import { loadTrackerDayDetail, type TrackerDayDetailCategory } from './trackerDayDetailService';
import { LIFESTYLE_ACHIEVEMENT_BY_ID } from '../../data/content/lifestyleAchievementsCatalog';
import { localDateWithDayStart } from '../rules/dates';
import * as profileRepo from '../../data/db/repositories/profileRepo';

const TRACKER_CATEGORIES: TrackerDayDetailCategory[] = [
  'sport',
  'vape',
  'porn',
  'alcohol',
  'screen_free',
  'divers',
];

export type JournalDayFilters = {
  includeTrackers: boolean;
  includePoints: boolean;
  includeAchievements: boolean;
  includeNotes: boolean;
};

export type JournalDayEntry = {
  kind: 'note' | 'points' | 'achievement' | 'tracker';
  id: string;
  title: string;
  detail?: string;
  at?: string;
};

export async function aggregateJournalDay(
  db: Db,
  localDate: string,
  filters: JournalDayFilters,
): Promise<JournalDayEntry[]> {
  const profile = await profileRepo.getProfile(db);
  const tz = profile?.timezone;
  const dayStart = profile?.dayStartHour ?? 4;
  const entries: JournalDayEntry[] = [];

  if (filters.includeNotes) {
    const notes = await db.getAllAsync<{ id: string; body: string; created_at: string }>(
      `SELECT id, body, created_at FROM journal_entries WHERE local_date = ? ORDER BY created_at ASC`,
      localDate,
    );
    for (const n of notes) {
      entries.push({
        kind: 'note',
        id: n.id,
        title: 'Note',
        detail: n.body,
        at: n.created_at,
      });
    }
  }

  if (filters.includePoints) {
    const rows = await lifestylePointsRepo.listForLocalDate(db, localDate, tz, dayStart);
    for (const r of rows) {
      const sign = r.amount >= 0 ? '+' : '';
      entries.push({
        kind: 'points',
        id: r.idempotencyKey,
        title: `${sign}${r.amount} points`,
        detail: r.origin,
        at: r.occurredAt,
      });
    }
  }

  if (filters.includeAchievements) {
    const unlocks = await achievementsRepo.listUnlocks(db);
    for (const u of unlocks) {
      const def = LIFESTYLE_ACHIEVEMENT_BY_ID[u.achievementId];
      const day = localDateWithDayStart(new Date(u.unlockedAt), dayStart, tz);
      if (day !== localDate) continue;
      entries.push({
        kind: 'achievement',
        id: u.achievementId,
        title: `Succès — ${def?.title ?? u.achievementId}`,
        detail: def?.blurb,
        at: u.unlockedAt,
      });
    }
  }

  if (filters.includeTrackers) {
    for (const cat of TRACKER_CATEGORIES) {
      const detail = await loadTrackerDayDetail(cat, localDate, {
        db,
        timeZone: tz,
        dayStartHour: dayStart,
      });
      for (const line of detail.lines) {
        entries.push({
          kind: 'tracker',
          id: `${cat}:${line.id}`,
          title: line.primary,
          detail: line.secondary,
        });
      }
    }
  }

  entries.sort((a, b) => (a.at ?? '').localeCompare(b.at ?? ''));
  return entries;
}