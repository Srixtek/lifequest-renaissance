import { migrate } from '../data/db/client';
import { exportBackupPayload, importBackupPayload } from '../domain/services/backupService';
import { confirmForgeCraft, confirmForgeUpgrade } from '../domain/services/forgeEquipmentService';
import * as campaignRepo from '../data/db/repositories/campaignRepo';
import * as forgeEquipmentRepo from '../data/db/repositories/forgeEquipmentRepo';
import * as rpgRepo from '../data/db/repositories/rpgRepo';
import { nodeSqliteAvailable, openNodeSqliteDb } from './helpers/nodeSqliteDb';

const suite = nodeSqliteAvailable() ? describe : describe.skip;

suite('Preview.17 — migration schéma 031 rempli → final', () => {
  test('fixture 031, import backup preview.16, FK, restore matrix', async () => {
    const t = await openNodeSqliteDb(':memory:', 31);
    await t.db.runAsync(
      `INSERT INTO wallet_ledger (id, resource, amount, reason, idempotency_key, created_at)
       VALUES ('g17','gold',320,'seed','seed:p17','2026-04-01T00:00:00.000Z')`,
    );
    await t.db.runAsync(
      `UPDATE kingdom_campaign SET highest_unlocked = 12,
         cleared_stages_json = '["eloria_forest_10","eloria_forest_11"]'`,
    );
    await rpgRepo.addShards(t.db, 8, 'seed', 'p17-shards');
    const ver31 = await t.db.getFirstAsync<{ version: number }>(`SELECT MAX(version) AS version FROM schema_migrations`);
    expect(Number(ver31?.version)).toBe(31);

    await migrate(t.db);
    const verFinal = await t.db.getFirstAsync<{ version: number }>(`SELECT MAX(version) AS version FROM schema_migrations`);
    expect(Number(verFinal?.version)).toBeGreaterThanOrEqual(34);

    const fk = await t.db.getAllAsync(`PRAGMA foreign_key_check`);
    expect(fk).toEqual([]);

    await confirmForgeCraft(t.db, 'eq_capuche_voyage');
    await confirmForgeUpgrade(t.db, 'eq_capuche_voyage', 0);
    const row = await forgeEquipmentRepo.getForgedEquipment(t.db, 'eq_capuche_voyage');
    expect(row?.acquisitionCycleId).toMatch(/^acq_/);

    const headSlot = await t.db.getFirstAsync<{ item_id: string | null }>(
      `SELECT item_id FROM equipment_slots WHERE slot = 'head'`,
    );
    expect(headSlot).toBeTruthy();

    const goldBeforeExport = await rpgRepo.getGoldBalance(t.db);
    const { manifest, data } = await exportBackupPayload(t.db, '0.2.0-preview.16-qa');
    const t2 = await openNodeSqliteDb();
    await importBackupPayload(t2.db, manifest as { format: string }, data);
    expect(await rpgRepo.getGoldBalance(t2.db)).toBe(goldBeforeExport);
    const progress = await campaignRepo.getCampaignProgress(t2.db);
    expect(progress.highestUnlocked).toBeGreaterThanOrEqual(11);
    expect(progress.clearedStageIds).toContain('eloria_forest_10');
    const restoredForge = await forgeEquipmentRepo.getForgedEquipment(t2.db, 'eq_capuche_voyage');
    expect(restoredForge?.upgradeLevel).toBe(1);
    const fk2 = await t2.db.getAllAsync(`PRAGMA foreign_key_check`);
    expect(fk2).toEqual([]);
    t.close();
    t2.close();
  });
});