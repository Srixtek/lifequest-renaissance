import { openNodeSqliteDb, nodeSqliteAvailable } from './helpers/nodeSqliteDb';
import * as lifestylePointsRepo from '../data/db/repositories/lifestylePointsRepo';
import {
  claimLifestyleAchievementStars,
  evaluateLifestyleAchievements,
} from '../domain/services/lifestyleAchievementService';
import * as achievementsRepo from '../data/db/repositories/lifestyleAchievementsRepo';
import { lifestylePointsLedgerKey } from '../domain/services/lifestylePointsService';
import { lifestyleAchievementStarLedgerSuffix } from '../domain/economy/lifestyleAchievementStarPolicy';
import { repairLegacyLifestyleAchievementStarCredits } from '../domain/services/lifestyleAchievementStarRepair';

const run = process.env.JEST_LIFESTYLE_PRODUCT === '1';
const describeIf = run && nodeSqliteAvailable() ? describe : describe.skip;

describeIf('LIFESTYLE 04-R3 — étoiles succès → ledger', () => {
  const prevLife = process.env.EXPO_PUBLIC_LIFESTYLE_PRODUCT;

  beforeAll(() => {
    process.env.EXPO_PUBLIC_LIFESTYLE_PRODUCT = '1';
    jest.resetModules();
  });

  afterAll(() => {
    process.env.EXPO_PUBLIC_LIFESTYLE_PRODUCT = prevLife ?? '0';
  });

  test('réclamation crédite le ledger (100 → 110) et est idempotente', async () => {
    const t = await openNodeSqliteDb();
    try {
      const now = new Date().toISOString();
      await t.db.runAsync(
        `INSERT INTO lifestyle_points_ledger
           (id, amount, category, origin, evidence_key, idempotency_key, compensation_ref, scale_version, occurred_at, created_at)
         VALUES ('seed100', 100, 'autre', 'seed', NULL, 'lifestyle-points:test-seed-100', NULL, 1, ?, ?)`,
        now,
        now,
      );
      expect(await lifestylePointsRepo.getTotalPoints(t.db)).toBe(100);
      await t.db.runAsync(
        `INSERT INTO journal_entries (id, local_date, body, created_at) VALUES ('j1','2026-06-01','x',?)`,
        now,
      );
      await evaluateLifestyleAchievements(t.db);
      expect(await claimLifestyleAchievementStars(t.db, 'first_journal')).toBe(true);
      expect(await lifestylePointsRepo.getTotalPoints(t.db)).toBe(110);
      expect(await claimLifestyleAchievementStars(t.db, 'first_journal')).toBe(false);
      expect(await lifestylePointsRepo.getTotalPoints(t.db)).toBe(110);
      const key = lifestylePointsLedgerKey(lifestyleAchievementStarLedgerSuffix('first_journal'));
      const row = await t.db.getFirstAsync<{ amount: number }>(
        `SELECT amount FROM lifestyle_points_ledger WHERE idempotency_key = ?`,
        key,
      );
      expect(row?.amount).toBe(10);
    } finally {
      t.close();
    }
  });

  test('réparation legacy — étoile déjà réclamée sans ledger', async () => {
    const t = await openNodeSqliteDb();
    try {
      const claimedAt = '2026-05-01T10:00:00.000Z';
      await t.db.runAsync(
        `INSERT INTO lifestyle_achievement_unlocks (achievement_id, catalog_version, unlocked_at, stars_claimed_at)
         VALUES ('first_journal', 3, ?, ?)`,
        claimedAt,
        claimedAt,
      );
      expect(await lifestylePointsRepo.getTotalPoints(t.db)).toBe(0);
      const n = await repairLegacyLifestyleAchievementStarCredits(t.db);
      expect(n).toBe(1);
      expect(await lifestylePointsRepo.getTotalPoints(t.db)).toBe(10);
      const n2 = await repairLegacyLifestyleAchievementStarCredits(t.db);
      expect(n2).toBe(0);
    } finally {
      t.close();
    }
  });

  test('claimLifestyleAchievementStars utilise une transaction exclusive', () => {
    const src = require('fs').readFileSync(
      require('path').join(__dirname, '../domain/services/lifestyleAchievementService.ts'),
      'utf8',
    );
    expect(src).toMatch(/withExclusiveTransactionAsync/);
  });
});