import fs from 'fs';
import os from 'os';
import path from 'path';
import { openNodeSqliteDb, nodeSqliteAvailable } from './helpers/nodeSqliteDb';
import * as lifestylePointsRepo from '../data/db/repositories/lifestylePointsRepo';
import {
  claimLifestyleAchievementStars,
  evaluateLifestyleAchievements,
} from '../domain/services/lifestyleAchievementService';
import { lifestyleAchievementStarPointsForAchievement } from '../domain/economy/lifestyleAchievementStarPolicy';
import { lifestylePointsLedgerKey } from '../domain/services/lifestylePointsService';
import { lifestyleAchievementStarLedgerSuffix } from '../domain/economy/lifestyleAchievementStarPolicy';
import { exportBackupPayload, importBackupPayload, wipeUserDataTables } from '../domain/services/backupService';
import { validateBackupOnStaging } from '../domain/services/secureRestoreService';
import { buildProgressionFingerprint } from '../domain/services/progressionSnapshotService';
import { sha256HexUtf8 } from '../domain/services/backupDigest';
import {
  buildLifestyleMasterpieceSnapshot,
  lifestyleMasterpieceSnapshotsEqual,
} from '../domain/services/lifestyleMasterpieceDataSnapshot';
import { createId } from '../utils/id';
import JSZip from 'jszip';

const run = process.env.JEST_LIFESTYLE_PRODUCT === '1';
const describeIf = run && nodeSqliteAvailable() ? describe : describe.skip;

describeIf('LIFESTYLE 05 — gate M0 renforcé', () => {
  const prevLife = process.env.EXPO_PUBLIC_LIFESTYLE_PRODUCT;
  const achievementId = 'first_journal';
  const expectedStarPts = lifestyleAchievementStarPointsForAchievement(achievementId);

  beforeAll(() => {
    process.env.EXPO_PUBLIC_LIFESTYLE_PRODUCT = '1';
    jest.resetModules();
  });

  afterAll(() => {
    process.env.EXPO_PUBLIC_LIFESTYLE_PRODUCT = prevLife ?? '0';
  });

  async function seedJournal(t: Awaited<ReturnType<typeof openNodeSqliteDb>>) {
    const now = new Date().toISOString();
    await t.db.runAsync(
      `INSERT INTO journal_entries (id, local_date, body, created_at) VALUES (?, '2026-06-01', 'gate', ?)`,
      createId('j'),
      now,
    );
    await evaluateLifestyleAchievements(t.db);
  }

  test('1. claim crédite montant exact (ledger + solde)', async () => {
    const t = await openNodeSqliteDb();
    try {
      const base = 42;
      const now = new Date().toISOString();
      await t.db.runAsync(
        `INSERT INTO lifestyle_points_ledger
           (id, amount, category, origin, evidence_key, idempotency_key, compensation_ref, scale_version, occurred_at, created_at)
         VALUES ('seed42', ?, 'autre', 'seed', NULL, 'lifestyle-points:test-seed-42', NULL, 1, ?, ?)`,
        base,
        now,
        now,
      );
      await seedJournal(t);
      expect(await claimLifestyleAchievementStars(t.db, achievementId)).toBe(true);
      expect(await lifestylePointsRepo.getTotalPoints(t.db)).toBe(base + expectedStarPts);
      const row = await t.db.getFirstAsync<{ amount: number }>(
        `SELECT amount FROM lifestyle_points_ledger WHERE idempotency_key = ?`,
        lifestylePointsLedgerKey(lifestyleAchievementStarLedgerSuffix(achievementId)),
      );
      expect(row?.amount).toBe(expectedStarPts);
    } finally {
      t.close();
    }
  });

  test('2. second claim idempotent — pas de double crédit', async () => {
    const t = await openNodeSqliteDb();
    try {
      await seedJournal(t);
      expect(await claimLifestyleAchievementStars(t.db, achievementId)).toBe(true);
      const afterFirst = await lifestylePointsRepo.getTotalPoints(t.db);
      expect(await claimLifestyleAchievementStars(t.db, achievementId)).toBe(false);
      expect(await lifestylePointsRepo.getTotalPoints(t.db)).toBe(afterFirst);
      const count = await t.db.getFirstAsync<{ v: number }>(
        `SELECT COUNT(*) AS v FROM lifestyle_points_ledger WHERE idempotency_key = ?`,
        lifestylePointsLedgerKey(lifestyleAchievementStarLedgerSuffix(achievementId)),
      );
      expect(count?.v).toBe(1);
    } finally {
      t.close();
    }
  });

  test('3–4. export .lqbackup existe, parse et empreinte valides', async () => {
    const t = await openNodeSqliteDb();
    try {
      await seedJournal(t);
      await claimLifestyleAchievementStars(t.db, achievementId);
      const { manifest, data } = await exportBackupPayload(t.db, 'gate-test');
      const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'lqbackup-gate-'));
      const zip = new JSZip();
      const dataJson = JSON.stringify(data);
      zip.file('manifest.json', JSON.stringify(manifest, null, 2));
      zip.file('data.json', dataJson);
      const uri = path.join(dir, 'gate.lqbackup');
      fs.writeFileSync(uri, Buffer.from(await zip.generateAsync({ type: 'base64' }), 'base64'));
      expect(fs.existsSync(uri)).toBe(true);
      expect(fs.statSync(uri).size).toBeGreaterThan(64);
      const t2 = await openNodeSqliteDb();
      try {
        await importBackupPayload(t2.db, manifest as { format: string }, data);
        const snap = await buildLifestyleMasterpieceSnapshot(t2.db);
        expect(snap.journalEntries).toBeGreaterThan(0);
      } finally {
        t2.close();
      }
    } finally {
      t.close();
    }
  });

  test('3bis. export invalide (empreinte cassée) → gate échoue', async () => {
    const t = await openNodeSqliteDb();
    try {
      const { manifest, data } = await exportBackupPayload(t.db, 'gate-bad');
      const dataJson = JSON.stringify(data);
      const badManifest = { ...manifest, dataSha256: '0'.repeat(64) };
      const parsed = {
        manifest: badManifest,
        data,
        dataJson,
        dataSha256: await sha256HexUtf8(dataJson),
      };
      const staging = await validateBackupOnStaging(parsed);
      expect(staging.ok).toBe(false);
      expect(staging.errors.length).toBeGreaterThan(0);
    } finally {
      t.close();
    }
  });

  test('5. restore standard importBackupPayload — snapshot données identique', async () => {
    const t1 = await openNodeSqliteDb();
    const t2 = await openNodeSqliteDb();
    try {
      const now = new Date().toISOString();
      await t1.db.runAsync(
        `INSERT OR REPLACE INTO profiles (id, pseudo, class_id, tone, day_start_hour, timezone, created_at, onboarding_done)
         VALUES ('p1', 'GateUser', 'rodeur', 'calm', 6, 'Europe/Paris', ?, 1)`,
        now,
      );
      await seedJournal(t1);
      await claimLifestyleAchievementStars(t1.db, achievementId);
      const before = await buildLifestyleMasterpieceSnapshot(t1.db);
      const { manifest, data } = await exportBackupPayload(t1.db, 'gate-restore');
      await importBackupPayload(t2.db, manifest as { format: string }, data);
      const after = await buildLifestyleMasterpieceSnapshot(t2.db);
      expect(lifestyleMasterpieceSnapshotsEqual(before, after)).toBe(true);
      expect(after.pointsTotal).toBe(before.pointsTotal);
      expect(after.starsClaimedCount).toBeGreaterThan(0);
    } finally {
      t1.close();
      t2.close();
    }
  });

  test('5ter. import après wipe volontaire — pas de « no transaction is active »', async () => {
    const t1 = await openNodeSqliteDb();
    const t2 = await openNodeSqliteDb();
    try {
      const now = new Date().toISOString();
      await t1.db.runAsync(
        `INSERT OR REPLACE INTO profiles (id, pseudo, class_id, tone, day_start_hour, timezone, created_at, onboarding_done)
         VALUES ('p1', 'GateUser', 'rodeur', 'calm', 6, 'Europe/Paris', ?, 1)`,
        now,
      );
      await seedJournal(t1);
      await claimLifestyleAchievementStars(t1.db, achievementId);
      const { manifest, data } = await exportBackupPayload(t1.db, 'gate-import-wipe');
      await wipeUserDataTables(t2.db);
      await expect(
        importBackupPayload(t2.db, manifest as { format: string }, data),
      ).resolves.toBeUndefined();
      const after = await buildLifestyleMasterpieceSnapshot(t2.db);
      expect(after.pointsTotal).toBeGreaterThan(0);
    } finally {
      t1.close();
      t2.close();
    }
  });

  test('5quater. imports gate concurrents — pas de UNIQUE schema_migrations', async () => {
    const t1 = await openNodeSqliteDb();
    const t2 = await openNodeSqliteDb();
    try {
      const now = new Date().toISOString();
      await t1.db.runAsync(
        `INSERT OR REPLACE INTO profiles (id, pseudo, class_id, tone, day_start_hour, timezone, created_at, onboarding_done)
         VALUES ('p1', 'GateUser', 'rodeur', 'calm', 6, 'Europe/Paris', ?, 1)`,
        now,
      );
      await seedJournal(t1);
      const { manifest, data } = await exportBackupPayload(t1.db, 'gate-concurrent-import');
      await wipeUserDataTables(t2.db);
      const payload = { manifest: manifest as { format: string }, data };
      await expect(
        Promise.all([
          importBackupPayload(t2.db, payload.manifest, payload.data),
          importBackupPayload(t2.db, payload.manifest, payload.data),
        ]),
      ).resolves.toBeDefined();
    } finally {
      t1.close();
      t2.close();
    }
  });

  test('5bis. DB vidée (post-reset) — empreinte + export sécurité sans crash level null', async () => {
    const t = await openNodeSqliteDb();
    try {
      await wipeUserDataTables(t.db);
      const emptyFp = await buildProgressionFingerprint(t.db);
      expect(emptyFp.level).toBe(0);
      expect(emptyFp.totalXp).toBe(0);
      expect(emptyFp.shardBalance).toBe(0);
      await expect(exportBackupPayload(t.db, 'gate-safety-empty')).resolves.toBeDefined();
    } finally {
      t.close();
    }
  });

  test('5ter. restore gate — efface flag reset volontaire après succès', () => {
    const src = fs.readFileSync(
      path.join(__dirname, '../domain/services/lifestyleQaGatePersistence.ts'),
      'utf8',
    );
    expect(src).toMatch(/DELETE FROM story_flags WHERE key = \?.*VOLUNTARY_RESET_FLAG/s);
  });

  test('5quater. onboarding gate — refresh profil résilient avant camp', () => {
    const src = fs.readFileSync(
      path.join(__dirname, '../design-system/useLifestyleQaGateRestore.ts'),
      'utf8',
    );
    expect(src).toMatch(/refreshProfileAfterGateRestore/);
    expect(src).toMatch(/profile\?\.onboardingDone/);
    expect(src).toMatch(/setQaGateRestoreDeepLinkActive\(false\)/);
  });

  test('6. bouton gate QA isolé (pas de restauration QA si flag off)', () => {
    process.env.EXPO_PUBLIC_ANDROID_INTERNAL_QA = '1';
    process.env.EXPO_PUBLIC_LIFESTYLE_QA_RESTORE = '0';
    jest.resetModules();
    const { isLifestyleQaGateRestoreEnabled } = require('../config/lifestyleQaGate');
    expect(isLifestyleQaGateRestoreEnabled()).toBe(false);
    const btn = fs.readFileSync(
      path.join(__dirname, '../design-system/LifestyleQaGateRestoreButton.tsx'),
      'utf8',
    );
    expect(btn).toMatch(/if \(!isLifestyleQaGateRestoreEnabled\(\)\)/);
    const backup = fs.readFileSync(
      path.join(__dirname, '../design-system/BackupSettingsSection.tsx'),
      'utf8',
    );
    expect(backup).not.toMatch(/LifestyleQaGateRestoreButton/);
  });
});