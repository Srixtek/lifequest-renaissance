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

function parsePointsAmount(title: string): number | null {
  const m = title.match(/^\+(\d+) points/);
  return m ? Number(m[1]) : null;
}

function evidenceHints(entry: JournalDayEntry): string[] {
  const hints: string[] = [entry.id];
  if (entry.detail) hints.push(entry.detail);
  return hints;
}

function pointLinksPrimary(point: JournalDayEntry, primary: JournalDayEntry): boolean {
  if (point.kind !== 'points') return false;
  const key = point.detail ?? '';
  const idem = point.id;
  const ev = point.evidenceKey ?? '';
  if (ev && evidenceHints(primary).some((h) => ev.includes(h) || h.includes(ev))) return true;
  if (primary.kind === 'tracker') {
    const [, lineId] = primary.id.split(':');
    if (lineId && (key.includes(lineId) || idem.includes(lineId))) return true;
  }
  if (primary.kind === 'mission' && (key.includes(primary.id) || idem.includes(primary.id))) return true;
  if (primary.kind === 'achievement') {
    const ach = primary.id.replace(/^.*:/, '');
    if (key.includes(ach) || idem.includes(ach) || idem.includes(`lifestyle-achievement:${ach}`)) return true;
  }
  if (primary.kind === 'routine' && (key.includes(primary.id) || idem.includes(primary.id))) return true;
  return false;
}

/** Regroupe les entrées brutes en événements chronologiques sans double comptage des étoiles. */
export function projectJournalEntries(raw: JournalDayEntry[]): JournalTimelineEvent[] {
  const points = raw.filter((e) => e.kind === 'points');
  const corrections = raw.filter((e) => e.kind === 'correction');
  const primaries = raw.filter((e) => e.kind !== 'points' && e.kind !== 'correction');
  const usedPointIds = new Set<string>();
  const events: JournalTimelineEvent[] = [];

  for (const p of primaries) {
    const linked = points.filter((pt) => pointLinksPrimary(pt, p));
    let stars = 0;
    const related: string[] = [];
    for (const pt of linked) {
      usedPointIds.add(pt.id);
      const amt = parsePointsAmount(pt.title);
      if (amt != null) stars += amt;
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
    const amt = parsePointsAmount(pt.title);
    events.push({
      id: pt.id,
      kind: 'points',
      at: pt.at,
      title: pt.title,
      subtitle: pt.detail,
      stars: amt ?? undefined,
      related: [],
    });
  }

  for (const c of corrections) {
    events.push({
      id: c.id,
      kind: 'correction',
      at: c.at,
      title: c.title,
      subtitle: c.detail,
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
    else activityCount += 1;
    if (e.kind === 'mission') missionsCount += 1;
    if (e.kind === 'routine') routinesCount += 1;
    if (e.stars) starsEarned += e.stars;
    else if (e.kind === 'points' && e.stars) starsEarned += e.stars;
    else if (e.kind === 'points') {
      const m = parsePointsAmount(e.title);
      if (m) starsEarned += m;
    }
  }
  return { activityCount, starsEarned, missionsCount, routinesCount, notesCount };
}