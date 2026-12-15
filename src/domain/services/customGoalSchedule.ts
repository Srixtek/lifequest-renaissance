import type { GoalScheduleKind } from '../models/types';

export type CustomGoalFrequency = 'daily' | 'weekly';

export type CustomGoalScheduleChoice = {
  frequency: CustomGoalFrequency;
  /** Requis si frequency === 'weekly' (1–7 validations / semaine). */
  weeklyTargetCount?: number | null;
};

export function resolveCustomGoalSchedule(choice: CustomGoalScheduleChoice): {
  scheduleKind: GoalScheduleKind;
  weeklyTargetCount: number | null;
} {
  if (choice.frequency === 'weekly') {
    const raw = choice.weeklyTargetCount ?? 2;
    const weeklyTargetCount = Math.min(7, Math.max(1, Math.round(raw)));
    return { scheduleKind: 'weekly', weeklyTargetCount };
  }
  return { scheduleKind: 'daily', weeklyTargetCount: null };
}

/** JSON stocké dans goal_versions.notes pour présentation (sans migration). */
export type CustomGoalPresentationMeta = {
  icon?: string;
  accentColor?: string;
};

const META_PREFIX = '@custom-meta:';

export function encodeCustomGoalNotes(meta: CustomGoalPresentationMeta, userNote?: string | null): string | null {
  const trimmed = userNote?.trim();
  const payload = JSON.stringify(meta);
  if (!trimmed) return `${META_PREFIX}${payload}`;
  return `${META_PREFIX}${payload}\n${trimmed}`;
}

export function customGoalCreatedAtEffectiveFrom(createdAtIso: string, startLocal?: string | null): string {
  if (startLocal?.trim()) return startLocal.trim().slice(0, 10);
  return createdAtIso.slice(0, 10);
}

export function parseCustomGoalNotes(notes: string | null | undefined): {
  meta: CustomGoalPresentationMeta;
  userNote: string | null;
} {
  if (!notes?.trim()) return { meta: {}, userNote: null };
  if (!notes.startsWith(META_PREFIX)) return { meta: {}, userNote: notes.trim() };
  const rest = notes.slice(META_PREFIX.length);
  const nl = rest.indexOf('\n');
  const jsonPart = nl >= 0 ? rest.slice(0, nl) : rest;
  const userNote = nl >= 0 ? rest.slice(nl + 1).trim() || null : null;
  try {
    const meta = JSON.parse(jsonPart) as CustomGoalPresentationMeta;
    return { meta: meta && typeof meta === 'object' ? meta : {}, userNote };
  } catch {
    return { meta: {}, userNote: notes.trim() };
  }
}