import { exportBackupPayload, importBackupPayload } from '../domain/services/backupService';
import * as rpgRepo from '../data/db/repositories/rpgRepo';
import { nodeSqliteAvailable, openNodeSqliteDb } from './helpers/nodeSqliteDb';

const suite = nodeSqliteAvailable() ? describe : describe.skip;

suite('Preview.15 — migration preview.14 QA → schéma final', () => {
  test('données type preview.14, schéma 028, FK, backup restore', async () => {
    const t = await openNodeSqliteDb();
    await t.db.runAsync(
      `INSERT INTO wallet_ledger (id, resource, amount, reason, idempotency_key, created_at)
       VALUES ('g1','gold',100,'seed','seed:mig','2026-03-11T00:00:00.000Z')`,
    );
    await t.db.runAsync(
      `INSERT INTO gold_compensation_debt (id, reference_key, amount_owed, reason, created_at)
       VALUES ('d1','debt:1',5,'test','2026-03-11T00:00:00.000Z')`,
    );
    await t.db.runAsync(
      `INSERT INTO quest_evidence_allocations
         (id, evidence_key, evidence_group, instance_id, source, claimed_at, weekly_bonus_share)
       VALUES ('q1','ev:1','grp:1','inst:1','sport','2026-03-11T00:00:00.000Z', 7)`,
    );
    await t.db.runAsync(
      `INSERT INTO economy_compensation_traces
         (id, evidence_key, instance_id, scope, gross_gold, wallet_reversed, debt_gold, reference_key, created_at)
       VALUES ('t1','ev:1','inst:1','weekly_partial',7,2,5,'comp:test','2026-03-11T00:00:00.000Z')`,
    );
    const ver = await t.db.getFirstAsync<{ version: number }>(`SELECT MAX(version) AS version FROM schema_migrations`);
    expect(Number(ver?.version)).toBeGreaterThanOrEqual(28);
    const fk = await t.db.getAllAsync(`PRAGMA foreign_key_check`);
    expect(fk).toEqual([]);
    expect(await rpgRepo.getGoldBalance(t.db)).toBe(100);
    const { manifest, data } = await exportBackupPayload(t.db, '0.2.0-preview.15-qa');
    const t2 = await openNodeSqliteDb();
    await importBackupPayload(t2.db, manifest as { format: string }, data);
    expect(await rpgRepo.getGoldBalance(t2.db)).toBe(100);
    const debt = await t2.db.getFirstAsync<{ amount_owed: number }>(
      `SELECT amount_owed FROM gold_compensation_debt WHERE id = 'd1'`,
    );
    expect(Number(debt?.amount_owed)).toBe(5);
    const share = await t2.db.getFirstAsync<{ weekly_bonus_share: number }>(
      `SELECT weekly_bonus_share FROM quest_evidence_allocations WHERE id = 'q1'`,
    );
    expect(Number(share?.weekly_bonus_share)).toBe(7);
    t.close();
    t2.close();
  });
});