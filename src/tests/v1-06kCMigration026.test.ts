jest.mock('expo-file-system/legacy', () => ({
  cacheDirectory: '/tmp/',
  documentDirectory: '/tmp/',
  EncodingType: { Base64: 'base64' },
  writeAsStringAsync: jest.fn(),
  readAsStringAsync: jest.fn(),
}));

import { migrate } from '../data/db/client';
import { migration026VoluntaryMainCloseSql } from '../data/db/migrations/026_voluntary_main_close';
import { nodeSqliteAvailable, openNodeSqliteDb, type TestDb } from './helpers/nodeSqliteDb';

const suite = nodeSqliteAvailable() ? describe : describe.skip;

suite('V1-06K-C — migration 026 (voluntary main close)', () => {
  let t: TestDb;

  beforeEach(async () => {
    t = await openNodeSqliteDb(':memory:', 25);
    await t.db.runAsync(
      `INSERT INTO vape_main_sessions (id, status, started_at, created_at, updated_at)
       VALUES ('vms_a', 'closed', '2026-03-10T08:00:00.000Z', '2026-03-10T08:00:00.000Z', '2026-03-10T08:00:00.000Z')`,
    );
    await t.db.runAsync(
      `INSERT INTO vape_main_claims (id, kind, session_id, step, requested_gold, granted_gold, ledger_key, claimed_at)
       VALUES ('vcl1', 'step', 'vms_a', 1, 2, 2, 'vape:main:vms_a:step:1', '2026-03-10T09:00:00.000Z')`,
    );
    await t.db.runAsync(
      `INSERT INTO porn_main_sessions (id, status, started_at, created_at, updated_at)
       VALUES ('pms_a', 'active', '2026-03-10T08:00:00.000Z', '2026-03-10T08:00:00.000Z', '2026-03-10T08:00:00.000Z')`,
    );
  });

  afterEach(() => t.close());

  test('migration 026 préserve sessions/claims et autorise end_reason voluntary', async () => {
    await migrate(t.db, 26);
    const vapeClaim = await t.db.getFirstAsync<{ session_id: string }>(
      `SELECT session_id FROM vape_main_claims WHERE id = 'vcl1'`,
    );
    expect(vapeClaim?.session_id).toBe('vms_a');
    await t.db.runAsync(
      `UPDATE vape_main_sessions SET status = 'closed', ended_at = '2026-03-10T09:00:00.000Z', duration_sec = 3600, end_reason = 'voluntary', updated_at = '2026-03-10T09:00:00.000Z' WHERE id = 'vms_a'`,
    );
    const row = await t.db.getFirstAsync<{ end_reason: string }>(`SELECT end_reason FROM vape_main_sessions WHERE id = 'vms_a'`);
    expect(row?.end_reason).toBe('voluntary');
    expect(migration026VoluntaryMainCloseSql).toMatch(/end_reason.*voluntary/);
  });

  test('FK vape_main_claims → vape_main_sessions après migration 026', async () => {
    const goldBefore = await t.db.getFirstAsync<{ gold: number }>(
      `SELECT COALESCE(SUM(amount), 0) AS gold FROM wallet_ledger WHERE resource = 'gold'`,
    );
    await migrate(t.db, 26);
    const fk = await t.db.getAllAsync<{ table: string; rowid: number; parent: string; fkid: number }>(
      `PRAGMA foreign_key_check`,
    );
    expect(fk).toEqual([]);
    const goldAfter = await t.db.getFirstAsync<{ gold: number }>(
      `SELECT COALESCE(SUM(amount), 0) AS gold FROM wallet_ledger WHERE resource = 'gold'`,
    );
    expect(Number(goldAfter?.gold)).toBe(Number(goldBefore?.gold));
    await expect(
      t.db.runAsync(
        `INSERT INTO vape_main_claims (id, kind, session_id, step, requested_gold, granted_gold, ledger_key, claimed_at)
         VALUES ('vcl_bad', 'step', 'missing', 1, 2, 2, 'vape:main:missing:step:1', '2026-03-10T09:00:00.000Z')`,
      ),
    ).rejects.toThrow();
  });
});