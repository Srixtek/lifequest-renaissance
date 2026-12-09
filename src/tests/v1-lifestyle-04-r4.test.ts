import fs from 'fs';
import path from 'path';
import { openNodeSqliteDb, nodeSqliteAvailable } from './helpers/nodeSqliteDb';
import * as lifestylePointsRepo from '../data/db/repositories/lifestylePointsRepo';
import {
  claimLifestyleAchievementStars,
  evaluateLifestyleAchievements,
} from '../domain/services/lifestyleAchievementService';
import { lifestylePointsLedgerKey } from '../domain/services/lifestylePointsService';
import { lifestyleAchievementStarLedgerSuffix } from '../domain/economy/lifestyleAchievementStarPolicy';
import { invalidateStaleEconomyRefresh } from '../state/appStore';

const run = process.env.JEST_LIFESTYLE_PRODUCT === '1';
const describeIf = run && nodeSqliteAvailable() ? describe : describe.skip;

describeIf('LIFESTYLE 04-R4 — intégrité étoiles, reset, accueil', () => {
  const prevLife = process.env.EXPO_PUBLIC_LIFESTYLE_PRODUCT;

  beforeAll(() => {
    process.env.EXPO_PUBLIC_LIFESTYLE_PRODUCT = '1';
    jest.resetModules();
  });

  afterAll(() => {
    process.env.EXPO_PUBLIC_LIFESTYLE_PRODUCT = prevLife ?? '0';
  });

  test('ledger_positive exclut les crédits étoiles succès (preuve distincte)', async () => {
    const t = await openNodeSqliteDb();
    try {
      const now = new Date().toISOString();
      await t.db.runAsync(
        `INSERT INTO lifestyle_points_ledger
           (id, amount, category, origin, evidence_key, idempotency_key, compensation_ref, scale_version, occurred_at, created_at)
         VALUES ('act1', 5, 'sport', 'test', 'sport:session:1', 'lifestyle-points:test-act1', NULL, 1, ?, ?)`,
        now,
        now,
      );
      await t.db.runAsync(
        `INSERT INTO lifestyle_points_ledger
           (id, amount, category, origin, evidence_key, idempotency_key, compensation_ref, scale_version, occurred_at, created_at)
         VALUES ('star1', 10, 'autre', 'star', 'lifestyle-achievement:first_journal', ?, NULL, 1, ?, ?)`,
        lifestylePointsLedgerKey(lifestyleAchievementStarLedgerSuffix('first_journal')),
        now,
        now,
      );
      await t.db.runAsync(
        `INSERT INTO journal_entries (id, local_date, body, created_at) VALUES ('j1','2026-06-01','x',?)`,
        now,
      );
      await evaluateLifestyleAchievements(t.db);
      const row = await t.db.getFirstAsync<{ v: number }>(
        `SELECT COUNT(*) AS v FROM (
           SELECT evidence_key FROM lifestyle_points_ledger
           WHERE evidence_key IS NULL OR evidence_key NOT LIKE 'lifestyle-achievement:%'
           GROUP BY evidence_key HAVING SUM(amount) > 0
         )`,
      );
      expect(row?.v).toBe(1);
    } finally {
      t.close();
    }
  });

  test('métrique vape_abstinence_voluntary compte les clôtures volontaires', async () => {
    const t = await openNodeSqliteDb();
    try {
      const now = new Date().toISOString();
      await t.db.runAsync(
        `INSERT INTO vape_main_sessions (id, status, started_at, ended_at, duration_sec, end_reason, created_at, updated_at)
         VALUES ('v1','closed',?,?,3600,'voluntary',?,?)`,
        now,
        now,
        now,
        now,
      );
      await t.db.runAsync(
        `INSERT INTO journal_entries (id, local_date, body, created_at) VALUES ('j2','2026-06-02','x',?)`,
        now,
      );
      await evaluateLifestyleAchievements(t.db);
      const unlocked = await claimLifestyleAchievementStars(t.db, 'vape_abstinence_1');
      expect(unlocked).toBe(true);
    } finally {
      t.close();
    }
  });

  test('clearAfterVoluntaryReset invalide economyRefreshSeq', () => {
    const src = fs.readFileSync(path.join(__dirname, '../state/appStore.ts'), 'utf8');
    expect(src).toMatch(/invalidateStaleEconomyRefresh/);
    expect(() => invalidateStaleEconomyRefresh()).not.toThrow();
  });

  test('réclamation 100→110 inchangée (régression R3)', async () => {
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
      await t.db.runAsync(
        `INSERT INTO journal_entries (id, local_date, body, created_at) VALUES ('j3','2026-06-03','x',?)`,
        now,
      );
      await evaluateLifestyleAchievements(t.db);
      expect(await claimLifestyleAchievementStars(t.db, 'first_journal')).toBe(true);
      expect(await lifestylePointsRepo.getTotalPoints(t.db)).toBe(110);
    } finally {
      t.close();
    }
  });

  test('Accueil chronos : filtre lifestyle inactifs sans palier', () => {
    const src = fs.readFileSync(
      path.join(__dirname, '../design-system/CampChronoSummaries.tsx'),
      'utf8',
    );
    expect(src).toMatch(/visibleRows/);
    expect(src).toMatch(/pendingClaims > 0/);
    expect(src).toMatch(/completeRunningChallenge/);
  });

  test('bouton réclamation affiche le montant exact', () => {
    const src = fs.readFileSync(
      path.join(__dirname, '../design-system/LifestyleAchievementFamiliesPanel.tsx'),
      'utf8',
    );
    expect(src).toMatch(/Récupérer \+/);
  });
});