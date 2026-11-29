import type { TrackingStatus } from '../models/types';

/** Marqueur dans `tracking_events.note` pour distinguer déclarations manuelles et projections tracker. */
export const HABIT_PROJ_PREFIX = '@habit-proj:';

export type HabitProjectionSource = 'proches' | 'sport' | 'vape' | 'porn' | 'alcohol' | 'screen';

export function habitProjectionNote(source: HabitProjectionSource, version = 1): string {
  return `${HABIT_PROJ_PREFIX}${source}:v${version}`;
}

export function isHabitProjectionNote(note: string | null | undefined): boolean {
  return typeof note === 'string' && note.startsWith(HABIT_PROJ_PREFIX);
}

/** Carte habitude : le tracker a déjà enregistré l'action du jour (évite double saisie). */
export function trackerCoversDailyAction(
  templateId: string | null,
  tracking: { status: TrackingStatus; note?: string | null; value?: number | null } | undefined,
): boolean {
  if (!tracking || !isHabitProjectionNote(tracking.note ?? null)) return false;
  if (templateId === 'call_family') return tracking.status === 'success';
  if (templateId === 'sport_minutes' || templateId === 'screen_free') {
    return tracking.value != null && tracking.value > 0;
  }
  if (templateId === 'alcohol_limit' || templateId === 'vape_sessions' || templateId === 'porn_abstinence') {
    return tracking.status !== 'unknown';
  }
  return false;
}