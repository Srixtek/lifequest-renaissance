import type { JournalDayEntry } from './journalDayAggregateService';

export type JournalTimelineEvent = {
  id: string;
  kind: JournalDayEntry['kind'];
  at?: string;
  title: string;
  subtitle?: string;
  stars?: number;
  related: string[];
};

function ledgerPointsAmount(entry: JournalDayEntry): number | null {
  if (entry.pointsAmount != null && Number.isFinite(entry.pointsAmount)) return entry.pointsAmount;
  const m = entry.title.match(/^([+-]?\d+) points?/);
  return m ? Number(m[1]) : null;
}

function evidenceKeysForPrimary(primary: JournalDayEntry): string[] {
  const keys = new Set<string>();
  if (primary.kind === 'tracker') {
    const [cat, lineId] = primary.id.split(':', 2);
    if (lineId) {
      keys.add(primary.id);
      keys.add(`${cat}_session:${lineId}`);
      keys.add(`sport_session:${lineId}`);
    }
  } else if (primary.kind === 'achievement') {
    keys.add(primary.id);
    keys.add(`lifestyle-achievement:${primary.id}`);
  } else if (primary.kind === 'mission') {
    keys.add(primary.id);
    if (primary.id.startsWith('pq:')) {
      const histId = primary.id.slice(3);
      keys.add(`personal-quest:${histId}`);
    }
  } else if (primary.kind === 'routine') {
    keys.add(primary.id);
    keys.add(`routine:${primary.id}`);
  }
  return [...keys];
}

function pointLinksPrimary(point: JournalDayEntry, primary: JournalDayEntry): boolean {
  if (point.kind !== 'points' || !point.evidenceKey) return false;
  const ev = point.evidenceKey.trim();
  if (!ev) return false;
  const keys = evidenceKeysForPrimary(primary);
  return keys.includes(ev);
}

/** Regroupe les entrées brutes en événements chronologiques sans double comptage des étoiles. */
export function projectJournalEntries(raw: JournalDayEntry[]): JournalTimelineEvent[] {
  const points = raw.filter((e) => e.kind === 'points');
  const corrections = raw.filter((e) => e.kind === 'correction');
  const primaries = raw.filter((e) => e.kind !== 'points' && e.kind !== 'correction');
  const usedPointIds = new Set<string>();
  const events: JournalTimelineEvent[] = [];

  for (const p of primaries) {
    const linked = points.filter((pt) => !usedPointIds.has(pt.id) && pointLinksPrimary(pt, p));
    let stars = 0;
    const related: string[] = [];
    for (const pt of linked) {
      usedPointIds.add(pt.id);
      const amt = ledgerPointsAmount(pt);
      if (amt != null && amt > 0) stars += amt;
      else if (amt != null && amt < 0) related.push(pt.title);
      else related.push(pt.title);
    }
    events.push({
      id: p.id,
      kind: p.kind,
      at: p.at,
      title: p.title,
      subtitle: p.detail,
      stars: stars > 0 ? stars : undefined,
      related,
    });
  }

  for (const pt of points) {
    if (usedPointIds.has(pt.id)) continue;
    const amt = ledgerPointsAmount(pt);
    events.push({
      id: pt.id,
      kind: 'points',
      at: pt.at,
      title: pt.title,
      subtitle: pt.detail,
      stars: amt != null && amt > 0 ? amt : undefined,
      related: [],
    });
  }

  for (const c of corrections) {
    const amt = ledgerPointsAmount(c);
    events.push({
      id: c.id,
      kind: 'correction',
      at: c.at,
      title: c.title,
      subtitle: c.detail,
      stars: amt != null && amt < 0 ? amt : undefined,
      related: [],
    });
  }

  events.sort((a, b) => {
    const ta = a.at ? Date.parse(a.at) : 0;
    const tb = b.at ? Date.parse(b.at) : 0;
    if (ta !== tb) return tb - ta;
    return a.title.localeCompare(b.title, 'fr');
  });

  return events;
}

export function summarizeTimeline(events: JournalTimelineEvent[]): {
  activityCount: number;
  starsEarned: number;
  missionsCount: number;
  routinesCount: number;
  notesCount: number;
} {
  let activityCount = 0;
  let starsEarned = 0;
  let missionsCount = 0;
  let routinesCount = 0;
  let notesCount = 0;
  for (const e of events) {
    if (e.kind === 'note') notesCount += 1;
    else if (e.kind === 'tracker') activityCount += 1;
    if (e.kind === 'mission') missionsCount += 1;
    if (e.kind === 'routine') routinesCount += 1;
    if (e.stars) starsEarned += e.stars;
  }
  return { activityCount, starsEarned, missionsCount, routinesCount, notesCount };
}