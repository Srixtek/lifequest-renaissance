import type { Db } from '../../data/db/client';
import * as lifestylePointsRepo from '../../data/db/repositories/lifestylePointsRepo';
import * as achievementsRepo from '../../data/db/repositories/lifestyleAchievementsRepo';
import { loadTrackerDayDetail, type TrackerDayDetailCategory } from './trackerDayDetailService';
import { LIFESTYLE_ACHIEVEMENT_BY_ID } from '../../data/content/lifestyleAchievementsCatalog';
import { addDays, localDateWithDayStart } from '../rules/dates';
import * as profileRepo from '../../data/db/repositories/profileRepo';
import { projectJournalEntries, summarizeTimeline, type JournalTimelineEvent } from './journalProjection';

export type { JournalTimelineEvent } from './journalProjection';

export type JournalDaySummary = {
  activityCount: number;
  starsEarned: number;
  missionsCount: number;
  routinesCount: number;
  notesCount: number;
};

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
  includeMissions: boolean;
  includeRoutines: boolean;
  includeCorrections: boolean;
};

export const DEFAULT_JOURNAL_DAY_FILTERS: JournalDayFilters = {
  includeTrackers: true,
  includePoints: true,
  includeAchievements: true,
  includeNotes: true,
  includeMissions: true,
  includeRoutines: true,
  includeCorrections: true,
};

export type JournalDayEntry = {
  kind: 'note' | 'points' | 'achievement' | 'tracker' | 'mission' | 'routine' | 'correction';
  id: string;
  title: string;
  detail?: string;
  at?: string;
  evidenceKey?: string | null;
  /** Montant registre (étoiles), prioritaire sur le parse du titre UI. */
  pointsAmount?: number;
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

  if (filters.includePoints || filters.includeCorrections) {
    const rows = await lifestylePointsRepo.listForLocalDate(db, localDate, tz, dayStart);
    for (const r of rows) {
      const isCorrection =
        r.origin.toLowerCase().includes('correction') ||
        r.origin.toLowerCase().includes('compensation') ||
        r.amount < 0;
      if (isCorrection && !filters.includeCorrections) continue;
      if (!isCorrection && !filters.includePoints) continue;
      const sign = r.amount >= 0 ? '+' : '';
      entries.push({
        kind: isCorrection ? 'correction' : 'points',
        id: r.idempotencyKey,
        title: `${sign}${r.amount} points`,
        detail: r.origin,
        at: r.occurredAt,
        evidenceKey: r.evidenceKey,
        pointsAmount: r.amount,
      });
    }
  }

  if (filters.includeMissions) {
    const claims = await db.getAllAsync<{ id: string; instance_id: string; claimed_at: string; source: string }>(
      `SELECT id, instance_id, claimed_at, source FROM quest_evidence_claims`,
    );
    for (const c of claims) {
      const day = localDateWithDayStart(new Date(c.claimed_at), dayStart, tz);
      if (day !== localDate) continue;
      entries.push({
        kind: 'mission',
        id: c.id,
        title: 'Mission validée',
        detail: c.source,
        at: c.claimed_at,
      });
    }
    try {
      const personal = await db.getAllAsync<{ id: string; completed_at: string; title: string }>(
        `SELECT h.id, h.completed_at, d.title
         FROM personal_quest_history h
         JOIN personal_quest_definitions d ON d.id = h.definition_id
         WHERE h.completed_at IS NOT NULL`,
      );
      for (const p of personal) {
        const day = localDateWithDayStart(new Date(p.completed_at), dayStart, tz);
        if (day !== localDate) continue;
        entries.push({
          kind: 'mission',
          id: `pq:${p.id}`,
          title: `Objectif perso — ${p.title}`,
          at: p.completed_at,
        });
      }
    } catch {
      /* table absente */
    }
  }

  if (filters.includeRoutines) {
    const runs = await db.getAllAsync<{
      id: string;
      routine_id: string;
      completed_at: string | null;
      started_at: string;
    }>(
      `SELECT id, routine_id, completed_at, started_at FROM lifestyle_routine_runs WHERE local_date = ?`,
      localDate,
    );
    for (const run of runs) {
      const routine = await db.getFirstAsync<{ name: string; icon: string }>(
        `SELECT name, icon FROM lifestyle_routines WHERE id = ?`,
        run.routine_id,
      );
      entries.push({
        kind: 'routine',
        id: run.id,
        title: `Routine ${routine?.icon ?? ''} ${routine?.name ?? ''}`.trim(),
        detail: run.completed_at ? 'Terminée' : 'En cours',
        at: run.completed_at ?? run.started_at,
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

export async function aggregateJournalDayTimeline(
  db: Db,
  localDate: string,
  filters: JournalDayFilters,
): Promise<JournalTimelineEvent[]> {
  const raw = await aggregateJournalDay(db, localDate, filters);
  return projectJournalEntries(raw);
}

export async function aggregateJournalDaySummary(
  db: Db,
  localDate: string,
  filters: JournalDayFilters,
): Promise<JournalDaySummary> {
  const timeline = await aggregateJournalDayTimeline(db, localDate, filters);
  return summarizeTimeline(timeline);
}

/** Comptes d'événements projetés par jour (marqueurs calendrier). */
export async function aggregateJournalActivityCounts(
  db: Db,
  startDate: string,
  endDate: string,
  filters: JournalDayFilters,
): Promise<Record<string, number>> {
  const out: Record<string, number> = {};
  for (let d = startDate; d <= endDate; d = addDays(d, 1)) {
    out[d] = 0;
  }
  for (let d = startDate; d <= endDate; d = addDays(d, 1)) {
    const timeline = await aggregateJournalDayTimeline(db, d, filters);
    out[d] = timeline.length;
  }
  return out;
}