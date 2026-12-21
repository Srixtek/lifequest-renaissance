import { projectJournalEntries } from '../domain/services/journalProjection';
import { openNodeSqliteDb, nodeSqliteAvailable } from './helpers/nodeSqliteDb';
import { lifestyleInternalQaVersionCodeMax } from './helpers/internalQaWorkflowVersion';
import * as lifestylePointsRepo from '../data/db/repositories/lifestylePointsRepo';
import {
  claimLifestyleAchievementStars,
  evaluateLifestyleAchievements,
  getAchievementProgress,
} from '../domain/services/lifestyleAchievementService';
import { LIFESTYLE_ACHIEVEMENT_BY_ID } from '../data/content/lifestyleAchievementsCatalog';
import { LIFESTYLE_ACHIEVEMENT_STAR_REWARDS_STABLE_V2 } from '../domain/economy/lifestyleAchievementStarRewardsStable';
import { getLifestylePointsFromActivities } from '../domain/services/lifestylePointsService';
import { formatCountDelta, previousBilanRange, resolveBilanRange } from '../domain/services/bilanPeriodService';
import type { BilanResolvedRange } from '../domain/services/bilanPeriodService';

const run = process.env.JEST_LIFESTYLE_PRODUCT === '1';
const describeIf = run ? describe : describe.skip;

describeIf('LIFESTYLE 05 M5 — bilan intégrité & succès', () => {
  test('récompenses stables — chaque succès du catalogue a un montant v2', () => {
    for (const def of Object.values(LIFESTYLE_ACHIEVEMENT_BY_ID)) {
      expect(LIFESTYLE_ACHIEVEMENT_STAR_REWARDS_STABLE_V2[def.id]).toBeGreaterThan(0);
    }
    expect(LIFESTYLE_ACHIEVEMENT_STAR_REWARDS_STABLE_V2.first_journal).toBe(10);
  });

  test('journal — une écriture ne rattache qu’une seule activité', () => {
    const raw = [
      { kind: 'tracker' as const, id: 'sport:s1', title: 'Marche', detail: '30 min', at: '2024-06-01T10:00:00Z' },
      { kind: 'tracker' as const, id: 'sport:s2', title: 'Course', detail: '20 min', at: '2024-06-01T11:00:00Z' },
      {
        kind: 'points' as const,
        id: 'pts1',
        title: '+5 points',
        detail: 'sport',
        at: '2024-06-01T10:01:00Z',
        evidenceKey: 'sport_session:s1',
      },
    ];
    const events = projectJournalEntries(raw);
    const withStars = events.filter((e) => (e.stars ?? 0) > 0);
    expect(withStars).toHaveLength(1);
    expect(withStars[0]?.id).toBe('sport:s1');
    expect(withStars[0]?.stars).toBe(5);
  });

  (nodeSqliteAvailable() ? test : test.skip)(
    '100 → 110 claim + pas de boucle points_total',
    async () => {
      const prev = process.env.EXPO_PUBLIC_LIFESTYLE_PRODUCT;
      process.env.EXPO_PUBLIC_LIFESTYLE_PRODUCT = '1';
      const t = await openNodeSqliteDb();
      try {
        const now = new Date().toISOString();
        await t.db.runAsync(
          `INSERT INTO lifestyle_points_ledger
             (id, amount, category, origin, evidence_key, idempotency_key, compensation_ref, scale_version, occurred_at, created_at)
           VALUES ('seed100', 100, 'autre', 'seed action', 'sport_session:seed', 'lifestyle-points:test-seed-100', NULL, 1, ?, ?)`,
          now,
          now,
        );
        expect(await lifestylePointsRepo.getTotalPoints(t.db)).toBe(100);
        expect(await getLifestylePointsFromActivities(t.db)).toBe(100);
        const points100 = LIFESTYLE_ACHIEVEMENT_BY_ID.points_100;
        let progress = await getAchievementProgress(t.db, points100);
        expect(progress.satisfied).toBe(true);
        expect(progress.current).toBe(100);
        await t.db.runAsync(
          `INSERT INTO journal_entries (id, local_date, body, created_at) VALUES ('j1','2026-06-01','x',?)`,
          now,
        );
        await evaluateLifestyleAchievements(t.db);
        expect(await claimLifestyleAchievementStars(t.db, 'first_journal')).toBe(true);
        expect(await lifestylePointsRepo.getTotalPoints(t.db)).toBe(110);
        expect(await getLifestylePointsFromActivities(t.db)).toBe(100);
        progress = await getAchievementProgress(t.db, points100);
        expect(progress.current).toBe(100);
        expect(await claimLifestyleAchievementStars(t.db, 'first_journal')).toBe(false);
        expect(await lifestylePointsRepo.getTotalPoints(t.db)).toBe(110);
      } finally {
        t.close();
        process.env.EXPO_PUBLIC_LIFESTYLE_PRODUCT = prev ?? '0';
      }
    },
  );

  test('comparaison — pas de delta si période précédente à zéro', () => {
    expect(formatCountDelta(5, 0)).toBeNull();
    expect(formatCountDelta(3, 2)).toBe('+1 vs période précédente');
  });

  test('période précédente — même longueur', () => {
    const range: BilanResolvedRange = {
      from: '2026-06-10',
      to: '2026-06-16',
      dates: ['2026-06-10', '2026-06-11', '2026-06-12', '2026-06-13', '2026-06-14', '2026-06-15', '2026-06-16'],
      label: 'test',
    };
    const prev = previousBilanRange(range);
    expect(prev?.from).toBe('2026-06-03');
    expect(prev?.to).toBe('2026-06-09');
  });

  (nodeSqliteAvailable() ? test : test.skip)('resolveBilanRange — période 7j', async () => {
    const t = await openNodeSqliteDb();
    try {
      const r = await resolveBilanRange(t.db, '7d', '2026-06-10', {
        now: new Date('2026-06-10T12:00:00.000Z'),
        timeZone: 'UTC',
        dayStartHour: 4,
      });
      expect(r.dates).toHaveLength(7);
      expect(r.to).toBe('2026-06-10');
    } finally {
      t.close();
    }
  });

  test('CI M5 — versionCode ≥ 1119', () => {
    const fs = require('fs');
    const path = require('path');
    const wf = fs.readFileSync(
      path.join(__dirname, '../../.github/workflows/android-internal-qa.yml'),
      'utf8',
    );
    expect(lifestyleInternalQaVersionCodeMax()).toBeGreaterThanOrEqual(1120);
    expect(wf).toMatch(/masterpiece-m[56]/);
  });
});