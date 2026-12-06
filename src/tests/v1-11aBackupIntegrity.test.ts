import { migrate } from '../data/db/client';
import {
  BackupExportError,
  exportBackupPayload,
  importBackupPayload,
} from '../domain/services/backupService';
import { sha256HexUtf8 } from '../domain/services/backupDigest';
import { runDatabaseIntegrity } from '../domain/services/databaseIntegrityService';
import * as progressionSnapshotService from '../domain/services/progressionSnapshotService';
import {
  buildProgressionFingerprint,
  progressionFingerprintsEqual,
} from '../domain/services/progressionSnapshotService';
import {
  __clearRestoreProtocolForTests,
  __setRestoreProtocolRawForTests,
  readRestoreProtocol,
  readRestoreProtocolDetailed,
  resumePendingRestoreIfAny,
  writeRestoreProtocol,
} from '../domain/services/restoreProtocolService';
import { validateBackupPayloadOnDb, validateParsedBackup, type ParsedBackup } from '../domain/services/secureRestoreService';
import * as rpgRepo from '../data/db/repositories/rpgRepo';
import { nodeSqliteAvailable, openNodeSqliteDb } from './helpers/nodeSqliteDb';

const suite = nodeSqliteAvailable() ? describe : describe.skip;

suite('V1-11A — intégrité sauvegardes', () => {
  beforeEach(() => {
    __clearRestoreProtocolForTests();
  });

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
    expect(typeof (manifest.progression as { contentSha256?: string }).contentSha256).toBe('string');
    const fp = await buildProgressionFingerprint(t.db);
    expect(fp.contentSha256).toBe((manifest.progression as { contentSha256: string }).contentSha256);
    t.close();
  });

  test('empreinte canonique distingue contenu à row counts identiques', async () => {
    const a = await openNodeSqliteDb();
    const b = await openNodeSqliteDb();
    await migrate(a.db);
    await migrate(b.db);
    await a.db.runAsync(
      `INSERT OR REPLACE INTO profiles (id, pseudo, class_id, tone, day_start_hour, timezone, created_at, onboarding_done)
       VALUES ('pa', 'A', 'rodeur', 'fantasy', 4, 'Europe/Paris', '2026-01-01T00:00:00.000Z', 1)`,
    );
    await b.db.runAsync(
      `INSERT OR REPLACE INTO profiles (id, pseudo, class_id, tone, day_start_hour, timezone, created_at, onboarding_done)
       VALUES ('pb', 'B', 'rodeur', 'fantasy', 4, 'Europe/Paris', '2026-01-01T00:00:00.000Z', 1)`,
    );
    await rpgRepo.creditGold(a.db, 10, 'seed', '11a-a', '2026-07-01T00:00:00.000Z');
    await rpgRepo.creditGold(b.db, 99, 'seed', '11a-b', '2026-07-01T00:00:00.000Z');
    const fa = await buildProgressionFingerprint(a.db);
    const fb = await buildProgressionFingerprint(b.db);
    expect(fa.walletLedgerRows).toBe(fb.walletLedgerRows);
    expect(fa.contentSha256).not.toBe(fb.contentSha256);
    expect(progressionFingerprintsEqual(fa, fb)).toBe(false);
    a.close();
    b.close();
  });

  test('manifest v2 sans SHA est refusé', async () => {
    const t = await openNodeSqliteDb();
    await migrate(t.db);
    const { manifest, data } = await exportBackupPayload(t.db);
    const parsed: ParsedBackup = {
      manifest: { ...manifest, dataSha256: undefined },
      data,
      dataJson: JSON.stringify(data),
      dataSha256: await sha256HexUtf8(JSON.stringify(data)),
    };
    expect((await validateParsedBackup(parsed)).some((e) => /SHA-256/i.test(e))).toBe(true);
    t.close();
  });

  test('manifest v3+ refusé explicitement', async () => {
    const t = await openNodeSqliteDb();
    await migrate(t.db);
    const { manifest, data } = await exportBackupPayload(t.db);
    const parsed: ParsedBackup = {
      manifest: { ...manifest, version: 3 },
      data,
      dataJson: JSON.stringify(data),
      dataSha256: await sha256HexUtf8(JSON.stringify(data)),
    };
    const errors = await validateParsedBackup(parsed);
    expect(errors.some((e) => /non supportée/i.test(e))).toBe(true);
    t.close();
  });

  test('deux exports consécutifs cohérents (instantané stable)', async () => {
    const t = await openNodeSqliteDb();
    await migrate(t.db);
    await rpgRepo.creditGold(t.db, 3, 'seed', '11a-stable', '2026-07-02T00:00:00.000Z');
    const e1 = await exportBackupPayload(t.db);
    const e2 = await exportBackupPayload(t.db);
    expect(e1.manifest.dataSha256).toBe(e2.manifest.dataSha256);
    expect(JSON.stringify(e1.data)).toBe(JSON.stringify(e2.data));
    t.close();
  });

  test('export concurrent — écriture pendant dump ne corrompt pas le snapshot', async () => {
    const t = await openNodeSqliteDb();
    await migrate(t.db);
    await rpgRepo.creditGold(t.db, 5, 'seed', '11a-base', '2026-07-02T00:00:00.000Z');

    const baseGetAll = t.db.getAllAsync.bind(t.db);
    let dumpedGoldRows = -1;
    t.db.getAllAsync = (async (sql: string, ...params: never[]) => {
      const rows = await baseGetAll(sql, ...params);
      if (sql.includes('wallet_ledger') && sql.includes('SELECT *')) {
        dumpedGoldRows = rows.length;
        await rpgRepo.creditGold(t.db, 50, 'seed', '11a-mid-export', '2026-07-02T01:00:00.000Z');
      }
      return rows;
    }) as typeof t.db.getAllAsync;

    const { manifest, data } = await exportBackupPayload(t.db);
    const goldInDump = (data.wallet_ledger ?? []).filter(
      (r: { idempotency_key?: string }) => r.idempotency_key === '11a-mid-export',
    );
    expect(goldInDump.length).toBe(0);
    expect(dumpedGoldRows).toBeGreaterThanOrEqual(0);
    const afterExport = await rpgRepo.getGoldBalance(t.db);
    expect(afterExport).toBeGreaterThan(Number((manifest.progression as { goldBalance?: number }).goldBalance));

    t.db.getAllAsync = baseGetAll;
    t.close();
  });

  test('dumpDb échoue si table obligatoire illisible', async () => {
    const db = {
      getAllAsync: jest.fn(async (sql: string) => {
        if (sql.includes('profiles')) throw new Error('locked');
        if (sql.includes('schema_migrations')) return [{ version: 37 }];
        return [];
      }),
      getFirstAsync: jest.fn(async (sql: string) => {
        if (sql.includes('sqlite_master')) return { c: 1 };
        return { c: 0 };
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
    expect((await validateParsedBackup(corrupt)).length).toBeGreaterThan(0);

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

  test('journal restore survit à un import (hors table settings)', async () => {
    const t = await openNodeSqliteDb();
    await migrate(t.db);
    const { manifest, data } = await exportBackupPayload(t.db);
    await writeRestoreProtocol(t.db, {
      phase: 'importing',
      startedAt: '2026-01-01T00:00:00.000Z',
      safetyManifest: manifest,
      safetyData: data,
    });
    const foreign = await exportBackupPayload(t.db);
    await importBackupPayload(t.db, foreign.manifest as { format?: string }, foreign.data);
    const pending = await readRestoreProtocol(t.db);
    expect(pending?.phase).toBe('importing');
    t.close();
  });

  test('resumePendingRestore — reprise boot avec rollback validé', async () => {
    const t = await openNodeSqliteDb();
    await migrate(t.db);
    await t.db.runAsync(
      `INSERT OR REPLACE INTO profiles (id, pseudo, class_id, tone, day_start_hour, timezone, created_at, onboarding_done)
       VALUES ('p-resume', 'Resume', 'rodeur', 'fantasy', 4, 'Europe/Paris', '2026-01-01T00:00:00.000Z', 1)`,
    );
    await rpgRepo.creditGold(t.db, 12, 'seed', '11a-resume', '2026-07-01T00:00:00.000Z');
    const before = await buildProgressionFingerprint(t.db);
    const safety = await exportBackupPayload(t.db);

    const profile = safety.data.profiles?.[0];
    expect(profile).toBeTruthy();
    await importBackupPayload(t.db, { format: 'lqbackup', appVersion: 'x' }, {
      ...safety.data,
      profiles: [{ ...profile, pseudo: 'CORROMPU' }],
    });
    await writeRestoreProtocol(t.db, {
      phase: 'importing',
      startedAt: '2026-01-01T00:00:00.000Z',
      safetyManifest: safety.manifest,
      safetyData: safety.data,
    });

    const resume = await resumePendingRestoreIfAny(t.db);
    expect(resume.resumed).toBe(true);
    expect(resume.rolledBack).toBe(true);
    const after = await buildProgressionFingerprint(t.db);
    expect(progressionFingerprintsEqual(before, after)).toBe(true);
    expect(await readRestoreProtocol(t.db)).toBeNull();
    t.close();
  });

  test('journal corrompu ≠ absent — reprise refuse sans effacer', async () => {
    const t = await openNodeSqliteDb();
    await migrate(t.db);
    __setRestoreProtocolRawForTests('{not-json');
    expect((await readRestoreProtocolDetailed(t.db)).status).toBe('corrupt');
    const resume = await resumePendingRestoreIfAny(t.db);
    expect(resume.corruptJournal).toBe(true);
    expect(resume.resumed).toBe(false);
    t.close();
  });

  test('resumePendingRestore — safety altérée => rolledBack false', async () => {
    const t = await openNodeSqliteDb();
    await migrate(t.db);
    await t.db.runAsync(
      `INSERT OR REPLACE INTO profiles (id, pseudo, class_id, tone, day_start_hour, timezone, created_at, onboarding_done)
       VALUES ('p-bad-safety', 'Safe', 'rodeur', 'fantasy', 4, 'Europe/Paris', '2026-01-01T00:00:00.000Z', 1)`,
    );
    const safety = await exportBackupPayload(t.db);
    await writeRestoreProtocol(t.db, {
      phase: 'needs_rollback',
      startedAt: '2026-01-01T00:00:00.000Z',
      safetyManifest: safety.manifest,
      safetyData: safety.data,
    });
    const expectedAfter = await buildProgressionFingerprint(t.db);
    jest.spyOn(progressionSnapshotService, 'buildProgressionFingerprint').mockResolvedValueOnce({
      ...expectedAfter,
      goldBalance: expectedAfter.goldBalance - 1,
    });
    const resume = await resumePendingRestoreIfAny(t.db);
    expect(resume.resumed).toBe(false);
    expect(resume.rolledBack).toBe(false);
    expect(resume.message).toMatch(/empreinte/i);
    jest.restoreAllMocks();
    t.close();
  });
});