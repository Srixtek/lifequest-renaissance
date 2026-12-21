import { addDays } from '../domain/rules/dates';
import { weekBoundsMondaySunday } from '../domain/rules/weeklyTracking';
import { isoWeekdayFromLocalDate } from '../domain/rules/bilanCalendar';
import { projectJournalEntries } from '../domain/services/journalProjection';
import { openNodeSqliteDb, nodeSqliteAvailable } from './helpers/nodeSqliteDb';
import { lifestyleInternalQaVersionCodeMax } from './helpers/internalQaWorkflowVersion';
import * as dbClient from '../data/db/client';
import { addJournalEntry, deleteJournalEntry, updateJournalEntry } from '../domain/services/toolsService';
import {
  aggregateJournalActivityCounts,
  aggregateJournalDayTimeline,
  DEFAULT_JOURNAL_DAY_FILTERS,
} from '../domain/services/journalDayAggregateService';

const run = process.env.JEST_LIFESTYLE_PRODUCT === '1';
const describeIf = run ? describe : describe.skip;

describeIf('LIFESTYLE 05 M4 — journal & calendrier', () => {
  test('semaine ISO lun–dim', () => {
    expect(weekBoundsMondaySunday('2024-01-03')).toEqual({ start: '2024-01-01', end: '2024-01-07' });
    expect(weekBoundsMondaySunday('2024-01-07')).toEqual({ start: '2024-01-01', end: '2024-01-07' });
    expect(weekBoundsMondaySunday('2024-01-08')).toEqual({ start: '2024-01-08', end: '2024-01-14' });
    expect(isoWeekdayFromLocalDate('2024-01-01')).toBe(0);
  });

  test('année bissextile — addDays', () => {
    expect(addDays('2024-02-28', 1)).toBe('2024-02-29');
    expect(addDays('2024-02-29', 1)).toBe('2024-03-01');
  });

  test('déduplication — étoiles rattachées à l’activité tracker', () => {
    const raw = [
      { kind: 'tracker' as const, id: 'sport:s1', title: 'Marche', detail: '30 min', at: '2024-06-01T10:00:00Z' },
      {
        kind: 'points' as const,
        id: 'pts1',
        title: '+5 points',
        detail: 'sport session',
        at: '2024-06-01T10:01:00Z',
        evidenceKey: 'sport_session:s1',
      },
    ];
    const events = projectJournalEntries(raw);
    expect(events).toHaveLength(1);
    expect(events[0].title).toBe('Marche');
    expect(events[0].stars).toBe(5);
  });

  (nodeSqliteAvailable() ? test : test.skip)('notes — création, modification, suppression', async () => {
    const t = await openNodeSqliteDb();
    const spy = jest.spyOn(dbClient, 'getDb').mockResolvedValue(t.db);
    try {
      await addJournalEntry(t.db, '2026-06-10', 'première note', null);
      let tl = await aggregateJournalDayTimeline(t.db, '2026-06-10', DEFAULT_JOURNAL_DAY_FILTERS);
      expect(tl.some((e) => e.kind === 'note' && e.subtitle === 'première note')).toBe(true);
      const row = await t.db.getFirstAsync<{ id: string }>(
        `SELECT id FROM journal_entries WHERE local_date = '2026-06-10'`,
      );
      await updateJournalEntry(t.db, row!.id, 'note modifiée');
      tl = await aggregateJournalDayTimeline(t.db, '2026-06-10', DEFAULT_JOURNAL_DAY_FILTERS);
      expect(tl.some((e) => e.subtitle === 'note modifiée')).toBe(true);
      await deleteJournalEntry(t.db, row!.id);
      tl = await aggregateJournalDayTimeline(t.db, '2026-06-10', DEFAULT_JOURNAL_DAY_FILTERS);
      expect(tl.filter((e) => e.kind === 'note')).toHaveLength(0);
    } finally {
      spy.mockRestore();
      t.close();
    }
  });

  test('CI M4 — versionCode ≥ 1118', () => {
    const fs = require('fs');
    const path = require('path');
    const wf = fs.readFileSync(
      path.join(__dirname, '../../.github/workflows/android-internal-qa.yml'),
      'utf8',
    );
    expect(lifestyleInternalQaVersionCodeMax()).toBeGreaterThanOrEqual(1118);
    expect(wf).toMatch(/masterpiece-m[456]/);
  });

  (nodeSqliteAvailable() ? test : test.skip)('marqueurs semaine — comptage par intervalle', async () => {
    const t = await openNodeSqliteDb();
    try {
      await addJournalEntry(t.db, '2026-06-10', 'a', null);
      await addJournalEntry(t.db, '2026-06-12', 'b', null);
      const counts = await aggregateJournalActivityCounts(
        t.db,
        '2026-06-10',
        '2026-06-12',
        DEFAULT_JOURNAL_DAY_FILTERS,
      );
      expect(counts['2026-06-10']).toBeGreaterThanOrEqual(1);
      expect(counts['2026-06-11'] ?? 0).toBe(0);
      expect(counts['2026-06-12']).toBeGreaterThanOrEqual(1);
    } finally {
      t.close();
    }
  });
});