import { getDb, type Db } from '@/src/data/db/client';
import * as diversRepo from '@/src/data/db/repositories/diversRepo';
import { DIVERS_ACTIVITY_BY_ID } from '@/src/data/content/diversActivities';
import { listDaySessions } from '@/src/domain/services/sportTrackerService';
import {
  SPORT_ACTIVITY_BY_ID,
  formatDistance,
  formatDuration,
  formatReps,
} from '@/src/domain/rules/sport';
import {
  ALCOHOL_TYPE_LABEL,
  alcoholLogicalDate,
  formatDrinksLabel,
  scaledToText,
} from '@/src/domain/rules/alcohol';
import * as alcoholRepo from '@/src/data/db/repositories/alcoholRepo';
import { listDayEntries } from '@/src/domain/services/alcoholTrackerService';
import * as profileRepo from '@/src/data/db/repositories/profileRepo';
import { addDays } from '@/src/domain/rules/dates';
import { SCREEN_FREE_MILESTONE_MINUTES } from '@/src/domain/models/challengeSession';
import { SCREEN_SESSION_MIN_SEC } from '@/src/domain/services/realActionRewardPolicy';
import type { SportSession } from '@/src/data/db/repositories/sportRepo';

export type TrackerDayDetailCategory = 'sport' | 'vape' | 'porn' | 'screen_free' | 'divers' | 'alcohol';

export type TrackerDayDetailLine = {
  id: string;
  primary: string;
  secondary?: string;
  muted?: boolean;
  struck?: boolean;
};

export type TrackerDayDetail = {
  localDate: string;
  emptyLabel: string;
  lines: TrackerDayDetailLine[];
};

async function profileCtx(db: Awaited<ReturnType<typeof getDb>>) {
  const profile = await profileRepo.getProfile(db);
  return {
    timeZone: profile?.timezone ?? undefined,
    dayStartHour: profile?.dayStartHour ?? 4,
  };
}

function formatWhen(iso: string, timeZone?: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString('fr-FR', { timeZone, day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
}

function sportSessionLines(sessions: SportSession[], timeZone?: string): TrackerDayDetailLine[] {
  return sessions.map((s) => {
    const act = SPORT_ACTIVITY_BY_ID[s.activityId];
    const parts: string[] = [];
    if (s.distanceM != null && s.distanceM > 0) parts.push(formatDistance(s.distanceM));
    if (s.durationSec != null && s.durationSec > 0) parts.push(formatDuration(s.durationSec));
    if (s.reps != null && s.reps > 0) parts.push(formatReps(s.reps));
  const cancelled = s.status === 'cancelled';
    const outcome =
      s.outcome === 'achieved' ? 'atteint' : s.outcome === 'failed' ? 'non atteint' : s.outcome === 'free' ? 'libre' : '';
    const secondary = [
      parts.join(' · ') || '—',
      outcome ? `objectif ${outcome}` : null,
      s.corrections > 0 ? `${s.corrections} correction(s)` : null,
      cancelled ? 'annulée' : null,
    ]
      .filter(Boolean)
      .join(' · ');
    return {
      id: s.id,
      primary: `${formatWhen(s.performedAt, timeZone)} · ${act?.label ?? s.activityId}${s.disciplineName ? ` (${s.disciplineName})` : ''}`,
      secondary,
      muted: cancelled,
      struck: cancelled,
    };
  });
}

async function abstinenceDayLines(
  db: Awaited<ReturnType<typeof getDb>>,
  table: 'vape_main_sessions' | 'porn_main_sessions',
  relapseReason: string,
  localDate: string,
  timeZone: string | undefined,
  dayStartHour: number,
): Promise<TrackerDayDetailLine[]> {
  const rows = await db.getAllAsync<{
    id: string;
    started_at: string;
    ended_at: string | null;
    end_reason: string | null;
    status: string;
    duration_sec: number | null;
  }>(`SELECT id, started_at, ended_at, end_reason, status, duration_sec FROM ${table}`);
  const lines: TrackerDayDetailLine[] = [];
  for (const s of rows) {
    const anchor = s.ended_at ?? s.started_at;
    const day = alcoholLogicalDate(new Date(anchor), timeZone, dayStartHour);
    if (day !== localDate) continue;
    const startDay = alcoholLogicalDate(new Date(s.started_at), timeZone, dayStartHour);
    if (s.status === 'voided') {
      lines.push({
        id: s.id,
        primary: `${formatWhen(s.started_at, timeZone)} · annulée`,
        secondary: 'session annulée — sans impact sur le calendrier',
        struck: true,
        muted: true,
      });
      continue;
    }
    const relapsed = s.end_reason === relapseReason;
    const voluntary = s.status === 'closed' && !relapsed;
    const dur = s.duration_sec != null ? Math.floor(s.duration_sec / 60) : null;
    lines.push({
      id: s.id,
      primary: relapsed
        ? `${formatWhen(anchor, timeZone)} · cédé`
        : voluntary
          ? `${formatWhen(anchor, timeZone)} · abstinence tenue${dur != null ? ` (${dur} min)` : ''}`
          : `${formatWhen(s.started_at, timeZone)} · période`,
      secondary: startDay !== localDate ? `début : ${startDay}` : undefined,
    });
  }
  lines.sort((a, b) => a.primary.localeCompare(b.primary));
  return lines;
}

export async function loadTrackerDayDetail(
  category: TrackerDayDetailCategory,
  localDate: string,
  opts?: { timeZone?: string; dayStartHour?: number; db?: Db },
): Promise<TrackerDayDetail> {
  const db = opts?.db ?? (await getDb());
  const ctx = opts?.timeZone != null ? { timeZone: opts.timeZone, dayStartHour: opts.dayStartHour ?? 4 } : await profileCtx(db);

  if (category === 'sport') {
    const sessions = await listDaySessions(db, localDate, true);
    const active = sessions.filter((s) => s.status === 'active');
    return {
      localDate,
      emptyLabel:
        sessions.length === 0 ? 'Aucune séance ce jour-là.' : active.length === 0 ? 'Séances annulées uniquement.' : 'Aucune séance active.',
      lines: sportSessionLines(sessions, ctx.timeZone),
    };
  }

  if (category === 'divers') {
    const rows = await diversRepo.listCompletionsForDay(db, localDate, true);
    return {
      localDate,
      emptyLabel: 'Aucune validation ce jour-là.',
      lines: rows.map((r) => {
        const title =
          r.customLabel?.trim() ||
          DIVERS_ACTIVITY_BY_ID[r.activityId]?.title ||
          r.activityId;
        const cancelled = r.status === 'cancelled';
        return {
          id: r.id,
          primary: `${formatWhen(r.confirmedAt, ctx.timeZone)} · ${title}`,
          secondary: cancelled ? 'annulée' : undefined,
          muted: cancelled,
          struck: cancelled,
        };
      }),
    };
  }

  if (category === 'alcohol') {
    const entries = await listDayEntries(db, localDate, true);
    const zeroDeclared = await alcoholRepo.hasActiveZeroDay(db, localDate);
    const lines: TrackerDayDetailLine[] = entries.map((c) => {
      const cancelled = c.status === 'cancelled';
      return {
        id: c.id,
        primary: `${formatWhen(c.consumedAt, ctx.timeZone)} · ${c.name || ALCOHOL_TYPE_LABEL[c.drinkType]} · ${formatDrinksLabel(c.alcoholMg)}`,
        secondary: [
          `${scaledToText(c.quantityX100, 2)} × ${scaledToText(c.volumeMlX10, 1)} ml`,
          c.note ? c.note : null,
          cancelled ? 'annulée' : null,
        ]
          .filter(Boolean)
          .join(' · '),
        muted: cancelled,
        struck: cancelled,
      };
    });
    if (zeroDeclared) {
      lines.unshift({
        id: `zero-${localDate}`,
        primary: 'Journée sans alcool déclarée explicitement',
        secondary: '≠ absence de saisie',
      });
    }
    return {
      localDate,
      emptyLabel: zeroDeclared
        ? 'Aucune boisson enregistrée — zéro déclaré.'
        : 'Aucune donnée renseignée ce jour-là.',
      lines,
    };
  }

  if (category === 'screen_free') {
    const lo = addDays(localDate, -1);
    const hi = addDays(localDate, 2);
    const rows = await db.getAllAsync<{
      id: string;
      started_utc: string;
      ended_utc: string | null;
      duration_sec: number | null;
      user_confirmed: number;
      state: string;
    }>(
      `SELECT id, started_utc, ended_utc, duration_sec, user_confirmed, state FROM challenge_sessions
       WHERE type = 'no_screen' AND state IN ('completed', 'interrupted')
         AND ended_utc IS NOT NULL AND substr(ended_utc, 1, 10) >= ? AND substr(ended_utc, 1, 10) <= ?`,
      lo,
      hi,
    );
    const sorted = [...rows].sort((a, b) => {
      const ea = a.ended_utc ?? '';
      const eb = b.ended_utc ?? '';
      return ea.localeCompare(eb) || a.id.localeCompare(b.id);
    });
    const lines: TrackerDayDetailLine[] = [];
    for (const s of sorted) {
      const ended = s.ended_utc!;
      const day = alcoholLogicalDate(new Date(ended), ctx.timeZone, ctx.dayStartHour);
      if (day !== localDate) continue;
      const dur = s.duration_sec ?? 0;
      const min = Math.floor(dur / 60);
      const confirmed = s.state === 'completed' && s.user_confirmed === 1;
      const rewarded = confirmed && dur >= SCREEN_SESSION_MIN_SEC;
      const shortConfirmed = confirmed && dur < SCREEN_SESSION_MIN_SEC;
      const interrupted = s.state === 'interrupted';
      const statusLabel = interrupted
        ? 'interrompue'
        : rewarded
          ? 'validée'
          : shortConfirmed
            ? 'validée (<15 min, sans récompense)'
            : 'non validée';
      const paliers = rewarded
        ? SCREEN_FREE_MILESTONE_MINUTES.filter((m) => min >= m)
            .map((m) => (m >= 60 ? `${m / 60} h` : `${m} min`))
            .join(', ')
        : '';
      lines.push({
        id: s.id,
        primary: `${formatWhen(ended, ctx.timeZone)} · ${statusLabel} · ${min} min`,
        secondary:
          rewarded && paliers
            ? `paliers : ${paliers}`
            : rewarded
              ? 'succès enregistré'
              : shortConfirmed
                ? 'enregistrée sans palier récompense'
                : interrupted
                  ? 'session interrompue'
                  : '≠ succès',
        muted: !rewarded,
      });
    }
    return {
      localDate,
      emptyLabel: 'Aucune session sans écran ce jour-là.',
      lines,
    };
  }

  if (category === 'vape') {
    const lines = await abstinenceDayLines(db, 'vape_main_sessions', 'vaped', localDate, ctx.timeZone, ctx.dayStartHour);
    return { localDate, emptyLabel: 'Aucun événement vape ce jour-là.', lines };
  }

  if (category === 'porn') {
    const lines = await abstinenceDayLines(db, 'porn_main_sessions', 'relapsed', localDate, ctx.timeZone, ctx.dayStartHour);
    return { localDate, emptyLabel: 'Aucun événement ce jour-là.', lines };
  }

  return { localDate, emptyLabel: 'Aucune donnée.', lines: [] };
}

export async function historicScreenFreeMilestones(): Promise<number[]> {
  const db = await getDb();
  const row = await db.getFirstAsync<{ best_sec: number | null }>(
    `SELECT MAX(duration_sec) AS best_sec FROM challenge_sessions
     WHERE type = 'no_screen' AND state = 'completed' AND user_confirmed = 1 AND duration_sec > 0`,
  );
  const min = row?.best_sec != null ? Math.floor(Number(row.best_sec) / 60) : 0;
  return SCREEN_FREE_MILESTONE_MINUTES.filter((m) => min >= m);
}