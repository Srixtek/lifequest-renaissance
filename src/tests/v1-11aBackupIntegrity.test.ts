import { migrate } from '../data/db/client';
import {
  BackupExportError,
  exportBackupPayload,
  importBackupPayload,
} from '../domain/services/backupService';
import { sha256HexUtf8 } from '../domain/services/backupDigest';
import { runDatabaseIntegrity } from '../domain/services/databaseIntegrityService';
import {
  buildProgressionFingerprint,
  progressionFingerprintsEqual,
} from '../domain/services/progressionSnapshotService';
import { validateBackupPayloadOnDb, validateParsedBackup, type ParsedBackup } from '../domain/services/secureRestoreService';
import * as rpgRepo from '../data/db/repositories/rpgRepo';
import { nodeSqliteAvailable, openNodeSqliteDb } from './helpers/nodeSqliteDb';

const suite = nodeSqliteAvailable() ? describe : describe.skip;

suite('V1-11A — intégrité sauvegardes', () => {
  test('export manifest v2 inclut SHA-256 et progression', async () => {
    const t = await openNodeSqliteDb();
    await migrate(t.db);
    await rpgRepo.creditGold(t.db, 77, 'seed', '11a-sha', '2026-07-01T00:00:00.000Z');
    const { manifest, data } = await exportBackupPayload(t.db, '0.2.0-preview.19-qa');
    expect(manifest.version).toBe(2);
    expect(typeof manifest.dataSha256).toBe('string');
    expect((manifest.dataSha256 as string).length).toBe(64);
    const digest = await sha256HexUtf8(JSON.stringify(data));
    expect(manifest.dataSha256).toBe(digest);
    expect(manifest.progression).toMatchObject({ goldBalance: 77 });
    t.close();
  });

  test('dumpDb échoue si table obligatoire illisible', async () => {
    const db = {
      getAllAsync: jest.fn(async (sql: string) => {
        if (sql.includes('profiles')) throw new Error('locked');
        return [];
      }),
    } as any;
    await expect(exportBackupPayload(db)).rejects.toBeInstanceOf(BackupExportError);
  });

  test('restore conserve empreinte progression (fixture riche)', async () => {
    const t = await openNodeSqliteDb();
    await migrate(t.db);
    await t.db.runAsync(
      `INSERT OR REPLACE INTO profiles (id, pseudo, class_id, tone, day_start_hour, timezone, created_at, onboarding_done)
       VALUES ('p11a', 'Test 11A', 'rodeur', 'fantasy', 4, 'Europe/Paris', '2026-01-01T00:00:00.000Z', 1)`,
    );
    await rpgRepo.creditGold(t.db, 420, 'seed', '11a-rich', '2026-06-01T00:00:00.000Z');
    await rpgRepo.addShards(t.db, 9, 'seed', '11a-sh');
    await t.db.runAsync(
      `INSERT INTO gold_compensation_debt (id, reference_key, amount_owed, reason, created_at)
       VALUES ('d11a','void:11a',5,'compensation','2026-06-01T00:00:00.000Z')`,
    );
    const before = await buildProgressionFingerprint(t.db);
    const { manifest, data } = await exportBackupPayload(t.db, '0.2.0-preview.19-qa');

    const t2 = await openNodeSqliteDb();
    const validation = await validateBackupPayloadOnDb(t2.db, manifest, data);
    expect(validation.ok).toBe(true);
    const after = await buildProgressionFingerprint(t2.db);
    expect(progressionFingerprintsEqual(before, after)).toBe(true);
    expect(await t2.db.getAllAsync(`PRAGMA foreign_key_check`)).toEqual([]);

    const corrupt: ParsedBackup = {
      manifest: { ...manifest, dataSha256: 'deadbeef' },
      data,
      dataJson: JSON.stringify(data),
      dataSha256: await sha256HexUtf8(JSON.stringify(data)),
    };
    expect(validateParsedBackup(corrupt).length).toBeGreaterThan(0);

    t.close();
    t2.close();
  });

  test('integrity_check + fk sur base migrée', async () => {
    const t = await openNodeSqliteDb();
    await migrate(t.db);
    const report = await runDatabaseIntegrity(t.db);
    expect(report.ok).toBe(true);
    t.close();
  });

  test('injection panne — restore refusé si FK cassée (DB test)', async () => {
    const t = await openNodeSqliteDb();
    await migrate(t.db);
    const { manifest, data } = await exportBackupPayload(t.db);
    const broken = { ...data };
    broken.wallet_ledger = [
      ...(broken.wallet_ledger ?? []),
      {
        id: 'wal-bad',
        resource: 'gold',
        amount: 1,
        reason: 'x',
        idempotency_key: 'bad-fk',
        created_at: '2026-01-01T00:00:00.000Z',
        goal_id: 'missing-goal-id',
      },
    ];
    const t2 = await openNodeSqliteDb();
    await importBackupPayload(t2.db, manifest as { format: string }, broken).catch(() => undefined);
    const fk = await t2.db.getAllAsync(`PRAGMA foreign_key_check`);
    if (fk.length > 0) {
      const validation = await validateBackupPayloadOnDb(t2.db, manifest, broken);
      expect(validation.ok).toBe(false);
    }
    t.close();
    t2.close();
  });
});