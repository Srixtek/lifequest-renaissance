import { migrate } from '../data/db/client';
import { exportBackupPayload, importBackupPayload } from '../domain/services/backupService';
import * as campaignRepo from '../data/db/repositories/campaignRepo';
import * as rpgRepo from '../data/db/repositories/rpgRepo';
import { nodeSqliteAvailable, openNodeSqliteDb } from './helpers/nodeSqliteDb';

const suite = nodeSqliteAvailable() ? describe : describe.skip;

suite('Preview.16 — migration schéma 028 rempli → final', () => {
  test('données preview.15, mig 029–031, FK, backup restore avancé', async () => {
    const t = await openNodeSqliteDb(':memory:', 28);
    await t.db.runAsync(
      `INSERT INTO wallet_ledger (id, resource, amount, reason, idempotency_key, created_at)
       VALUES ('g1','gold',250,'seed','seed:mig16','2026-03-11T00:00:00.000Z')`,
    );
    await t.db.runAsync(
      `INSERT INTO gold_compensation_debt (id, reference_key, amount_owed, reason, created_at)
       VALUES ('d1','debt:16',8,'test','2026-03-11T00:00:00.000Z')`,
    );
    await t.db.runAsync(
      `INSERT INTO quest_evidence_allocations
         (id, evidence_key, evidence_group, instance_id, source, claimed_at, weekly_bonus_share)
       VALUES ('q16','ev:16','grp:16','inst:16','sport','2026-03-11T00:00:00.000Z', 5)`,
    );
    await t.db.runAsync(
      `UPDATE kingdom_campaign SET highest_unlocked = 10,
         cleared_stages_json = '["eloria_forest_10"]',
         stage_stats_json = '{"eloria_forest_10":{"wins":1,"defeats":0}}'`,
    );
    const ver28 = await t.db.getFirstAsync<{ version: number }>(`SELECT MAX(version) AS version FROM schema_migrations`);
    expect(Number(ver28?.version)).toBe(28);

    await migrate(t.db);
    const verFinal = await t.db.getFirstAsync<{ version: number }>(`SELECT MAX(version) AS version FROM schema_migrations`);
    expect(Number(verFinal?.version)).toBeGreaterThanOrEqual(32);

    const fk = await t.db.getAllAsync(`PRAGMA foreign_key_check`);
    expect(fk).toEqual([]);

    const progress = await campaignRepo.getCampaignProgress(t.db);
    expect(progress.highestUnlocked).toBe(11);
    expect(progress.clearedStageIds).toContain('eloria_forest_10');
    const beaten10 = campaignRepo.recordStageOutcome(
      progress,
      'eloria_forest_10',
      'victory',
      '2026-03-11T12:00:00.000Z',
    );
    expect(beaten10.highestUnlocked).toBe(11);
    await campaignRepo.saveCampaignProgress(t.db, beaten10);

    const forgedCol = await t.db.getFirstAsync<{ c: number }>(
      `SELECT COUNT(*) AS c FROM sqlite_master WHERE type = 'table' AND name = 'forged_equipment'`,
    );
    expect(Number(forgedCol?.c)).toBe(1);

    expect(await rpgRepo.getGoldBalance(t.db)).toBe(250);
    const { manifest, data } = await exportBackupPayload(t.db, '0.2.0-preview.16-qa');
    const t2 = await openNodeSqliteDb();
    await importBackupPayload(t2.db, manifest as { format: string }, data);
    expect(await rpgRepo.getGoldBalance(t2.db)).toBe(250);
    const p2 = await campaignRepo.getCampaignProgress(t2.db);
    expect(p2.highestUnlocked).toBeGreaterThanOrEqual(10);
    const share = await t2.db.getFirstAsync<{ weekly_bonus_share: number }>(
      `SELECT weekly_bonus_share FROM quest_evidence_allocations WHERE id = 'q16'`,
    );
    expect(Number(share?.weekly_bonus_share)).toBe(5);
    t.close();
    t2.close();
  });
});