/** Repères longue durée pornographie — présentation (barèmes or = 11E). */

import { PORN_RECORD_BONUS, formatDuration } from './pornMain';

export type LongRecordVisualState = 'future' | 'reached_unconfirmed' | 'claimed' | 'next';

export interface LongRecordRailNode {
  minutes: number;
  label: string;
  state: LongRecordVisualState;
}

/** Fenêtre autour du prochain seuil (1j, 2j, 7j…) — états depuis claims réels, pas la durée seule. */
export function pornLongRecordRailNodes(
  elapsedSec: number,
  claimedRecordMinutes: ReadonlySet<number>,
  pendingRecordMinutes: ReadonlySet<number>,
  opts?: { maxNodes?: number },
): LongRecordRailNode[] {
  const maxNodes = opts?.maxNodes ?? 7;
  const thresholds = PORN_RECORD_BONUS.filter((t) => t.minutes >= 1440);
  if (thresholds.length === 0) return [];
  const safe = Math.max(0, Math.floor(elapsedSec));
  const reachedMinutes = new Set<number>();
  for (const t of thresholds) {
    if (safe >= t.minutes * 60) reachedMinutes.add(t.minutes);
  }
  const nextThreshold =
    thresholds.find((t) => safe < t.minutes * 60)?.minutes ?? thresholds[thresholds.length - 1]!.minutes;
  const focusIdx = Math.max(0, thresholds.findIndex((t) => t.minutes === nextThreshold));
  const half = Math.floor(maxNodes / 2);
  const from = Math.max(0, focusIdx - half);
  const slice = thresholds.slice(from, from + maxNodes);

  return slice.map((t) => {
    const reached = reachedMinutes.has(t.minutes);
    let state: LongRecordVisualState;
    if (claimedRecordMinutes.has(t.minutes)) state = 'claimed';
    else if (pendingRecordMinutes.has(t.minutes)) state = 'reached_unconfirmed';
    else if (t.minutes === nextThreshold && !reached) state = 'next';
    else if (reached) state = 'reached_unconfirmed';
    else state = 'future';
    return {
      minutes: t.minutes,
      label: formatDuration(t.minutes * 60),
      state,
    };
  });
}