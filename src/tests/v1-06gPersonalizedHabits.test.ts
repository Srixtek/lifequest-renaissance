import { presentHabitCard } from '../domain/content/habitPresentation';
import type { GoalDefinition } from '../domain/models/types';
import * as challengeSessionRepo from '../data/db/repositories/challengeSessionRepo';
import { nodeSqliteAvailable, openNodeSqliteDb, type TestDb } from './helpers/nodeSqliteDb';

const suite = nodeSqliteAvailable() ? describe : describe.skip;

function goal(partial: Partial<GoalDefinition> & Pick<GoalDefinition, 'id' | 'templateId' | 'kind'>): GoalDefinition {
  return {
    title: partial.title ?? 'Test',
    unit: partial.unit ?? 'min',
    weight: 1,
    status: 'active',
    sensitive: false,
    followWithoutXp: false,
    createdAt: '2026-01-01T00:00:00.000Z',
    categoryId: null,
    ...partial,
  } as GoalDefinition;
}

suite('V1-06G — expériences par catégorie', () => {
  let t: TestDb;

  beforeEach(async () => {
    t = await openNodeSqliteDb();
  });

  afterEach(() => t.close());

  test('screen_free couvert par chrono : pas de champ minutes redondant', () => {
    const g = goal({ id: 'g1', templateId: 'screen_free', kind: 'duration', unit: 'min' });
    const card = presentHabitCard(
      g,
      { unit: 'min', target: 30, scheduleKind: 'daily', weeklyTarget: null },
      { status: 'success', value: 25, note: '@habit-proj:screen:v1' },
      0,
    );
    expect(card.suppressNumericLog).toBe(true);
    expect(card.trackerRecordedHint).toMatch(/sans écran/i);
  });

  test('record sans écran : meilleure session sur tout l’historique, pas seulement les 5 récentes', async () => {
    await t.db.runAsync(
      `INSERT INTO challenge_sessions (id, type, state, started_utc, ended_utc, target_duration_sec, duration_sec, user_confirmed, user_confirmed_duration_sec, created_at, updated_at)
       VALUES
         ('cs_a', 'no_screen', 'completed', '2026-03-01T08:00:00.000Z', '2026-03-01T08:15:00.000Z', 900, 900, 1, NULL, 'x', 'x'),
         ('cs_b', 'no_screen', 'completed', '2026-03-02T08:00:00.000Z', '2026-03-02T09:00:00.000Z', 3600, 3600, 1, NULL, 'x', 'x'),
         ('cs_c', 'no_screen', 'completed', '2026-03-03T08:00:00.000Z', '2026-03-03T08:10:00.000Z', 600, 600, 1, NULL, 'x', 'x')`,
    );
    expect(await challengeSessionRepo.bestValidatedMinutes(t.db, 'no_screen')).toBe(60);
    const recent = await challengeSessionRepo.listRecent(t.db, 'no_screen', 2);
    expect(recent).toHaveLength(2);
    expect(await challengeSessionRepo.bestValidatedMinutes(t.db, 'no_screen')).toBeGreaterThan(
      Math.floor((recent[0]?.durationSec ?? 0) / 60),
    );
  });
});