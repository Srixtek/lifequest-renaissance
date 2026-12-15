/**
 * MASTERPIECE REDEMPTION — Phase B intégrité (fixture 90j, migration, backup, routines).
 */
import { migrate } from '../data/db/client';
import {
  exportBackupPayload,
  importBackupPayload,
  wipeUserDataTables,
} from '../domain/services/backupService';
import { sha256HexUtf8 } from '../domain/services/backupDigest';
import {
  buildProgressionFingerprint,
  progressionFingerprintsEqual,
} from '../domain/services/progressionSnapshotService';
import { validateBackupOnStaging, validateBackupPayloadOnDb, type ParsedBackup } from '../domain/services/secureRestoreService';
import { voluntaryLifestyleDataReset, LIFESTYLE_RESET_CONFIRM_PHRASE } from '../domain/services/lifestyleDataResetService';
import {
  completeRoutineStep,
  createRoutine,
  getOrStartRun,
  tryCompleteRoutine,
  weekdayMaskForDays,
} from '../domain/services/lifestyleRoutineService';
import * as routinesRepo from '../data/db/repositories/lifestyleRoutinesRepo';
import { loadHomeLayout } from '../domain/services/lifestyleHomeLayoutService';
import { nodeSqliteAvailable, openNodeSqliteDb } from './helpers/nodeSqliteDb';
import {
  assertFixtureNonEmpty,
  seedLifestyleRedemptionFixture,
} from './helpers/lifestyleRedemptionFixture';

const run = process.env.JEST_LIFESTYLE_PRODUCT === '1';
const describeIf = run && nodeSqliteAvailable() ? describe : describe.skip;

async function sumPoints(db: import('../data/db/client').Db): Promise<number> {
  const r = await db.getFirstAsync<{ s: number }>(`SELECT COALESCE(SUM(amount), 0) AS s FROM lifestyle_points_ledger`);
  return Number(r?.s ?? 0);
}

describeIf('LIFESTYLE 05 redemption B — intégrité', () => {
  test('fixture 90j — contenu non vide (pas de faux positif 0→0)', async () => {
    const t = await openNodeSqliteDb();
  try {
      const stats = await seedLifestyleRedemptionFixture(t.db);
      assertFixtureNonEmpty(stats);
      expect(stats.pointsTotal).toBeGreaterThanOrEqual(150);
      expect(stats.categoriesWithGoals).toBe(8);
      expect(stats.journalEntries).toBeGreaterThanOrEqual(20);
      const layout = await loadHomeLayout(t.db);
      expect(layout.detailLevel).toBe('compact');
    } finally {
      t.close();
    }
  });

  test('export / restore — empreinte identique sur fixture riche', async () => {
    const t = await openNodeSqliteDb();
    try {
      await seedLifestyleRedemptionFixture(t.db);
      const before = await buildProgressionFingerprint(t.db);
      expect(before.pseudo).toBe('Fixture90j');
      expect(before.goalCount).toBeGreaterThanOrEqual(7);
      const { manifest, data } = await exportBackupPayload(t.db, 'redemption-b');
      const t2 = await openNodeSqliteDb();
      const validation = await validateBackupPayloadOnDb(t2.db, manifest, data);
      expect(validation.ok).toBe(true);
      const after = await buildProgressionFingerprint(t2.db);
      expect(progressionFingerprintsEqual(before, after)).toBe(true);
      expect(await sumPoints(t2.db)).toBeGreaterThan(0);
      t2.close();
    } finally {
      t.close();
    }
  });

  test('backup corrompu — rejet explicite (SHA invalide)', async () => {
    const t = await openNodeSqliteDb();
    try {
      await seedLifestyleRedemptionFixture(t.db);
      const { manifest, data } = await exportBackupPayload(t.db);
      const dataJson = JSON.stringify(data);
      const parsed: ParsedBackup = {
        manifest: { ...manifest, dataSha256: 'f'.repeat(64) },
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

  test('reset volontaire — lecture vide après effacement (échec si on attend des données)', async () => {
    const t = await openNodeSqliteDb();
    try {
      const stats = await seedLifestyleRedemptionFixture(t.db);
      assertFixtureNonEmpty(stats);
      await voluntaryLifestyleDataReset(t.db, LIFESTYLE_RESET_CONFIRM_PHRASE);
      const pts = await sumPoints(t.db);
      expect(pts).toBe(0);
      const goals = Number((await t.db.getFirstAsync<{ c: number }>(`SELECT COUNT(*) AS c FROM goal_definitions`))?.c ?? -1);
      expect(goals).toBe(0);
      const fp = await buildProgressionFingerprint(t.db);
      expect(fp.pseudo).toBeNull();
    } finally {
      t.close();
    }
  });

  test('migration 41→42 — upgrade in-place conserve pseudo, objectifs et points', async () => {
    const t = await openNodeSqliteDb(undefined, 41);
    try {
      await seedLifestyleRedemptionFixture(t.db);
      const before = await buildProgressionFingerprint(t.db);
      expect(before.schemaMaxVersion).toBe(41);
      const pointsBefore = await sumPoints(t.db);
      expect(pointsBefore).toBeGreaterThan(0);

      await migrate(t.db);
      const after = await buildProgressionFingerprint(t.db);
      expect(after.schemaMaxVersion).toBeGreaterThanOrEqual(42);
      expect(after.pseudo).toBe(before.pseudo);
      expect(after.goalCount).toBe(before.goalCount);
      expect(await sumPoints(t.db)).toBe(pointsBefore);
    } finally {
      t.close();
    }
  });

  test('routine — tryCompleteRoutine idempotent (completedAt stable)', async () => {
    const t = await openNodeSqliteDb();
    try {
      const rid = await createRoutine(t.db, {
        name: 'Idem',
        icon: '✓',
        color: '#111',
        weekdaysMask: weekdayMaskForDays([0, 1, 2, 3, 4, 5, 6]),
        steps: [{ stepType: 'confirm', title: 'A' }],
      });
      const step = (await routinesRepo.listSteps(t.db, rid))[0]!;
      const run = await getOrStartRun(t.db, rid, '2026-10-05');
      await completeRoutineStep(t.db, run.id, step.id, { localDate: '2026-10-05', step, skipProof: true });
      expect(await tryCompleteRoutine(t.db, run.id, rid)).toBe(true);
      const first = await routinesRepo.getRunById(t.db, run.id);
      expect(first?.status).toBe('completed');
      expect(first?.completedAt).toBeTruthy();
      const stamp = first!.completedAt;
      expect(await tryCompleteRoutine(t.db, run.id, rid)).toBe(true);
      const second = await routinesRepo.getRunById(t.db, run.id);
      expect(second?.completedAt).toBe(stamp);
    } finally {
      t.close();
    }
  });

  test('wipeUserDataTables — tables utilisateur vides lisibles sans faux succès', async () => {
    const t = await openNodeSqliteDb();
    try {
      await seedLifestyleRedemptionFixture(t.db);
      await wipeUserDataTables(t.db);
      const journal = Number(
        (await t.db.getFirstAsync<{ c: number }>(`SELECT COUNT(*) AS c FROM journal_entries`))?.c ?? -1,
      );
      if (journal !== 0) throw new Error(`lecture attendue vide: journal_entries=${journal}`);
      expect(await sumPoints(t.db)).toBe(0);
    } finally {
      t.close();
    }
  });
});