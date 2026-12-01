import { migrate } from '../data/db/client';
import { exportBackupPayload, importBackupPayload } from '../domain/services/backupService';
import { confirmForgeCraft, confirmForgeUpgrade } from '../domain/services/forgeEquipmentService';
import { confirmUnlockHeroSkill } from '../domain/services/heroSkillService';
import { startCombat } from '../domain/services/kingdomService';
import * as campaignRepo from '../data/db/repositories/campaignRepo';
import * as forgeEquipmentRepo from '../data/db/repositories/forgeEquipmentRepo';
import * as rpgRepo from '../data/db/repositories/rpgRepo';
import { nodeSqliteAvailable, openNodeSqliteDb } from './helpers/nodeSqliteDb';

const suite = nodeSqliteAvailable() ? describe : describe.skip;

suite('Preview.19 — progression QA18 peuplée', () => {
  test('schéma 034, export preview.18, restore matrix + FK', async () => {
    const t = await openNodeSqliteDb();
    const ver = await t.db.getFirstAsync<{ version: number }>(`SELECT MAX(version) AS version FROM schema_migrations`);
    expect(Number(ver?.version)).toBeGreaterThanOrEqual(34);

    await rpgRepo.creditGold(t.db, 420, 'seed', 'p19-seed', '2026-06-01T00:00:00.000Z');
    await rpgRepo.addShards(t.db, 12, 'seed', 'p19-shards');
    await t.db.runAsync(
      `INSERT INTO gold_compensation_debt (id, reference_key, amount_owed, reason, created_at)
       VALUES ('d19','void:p19',8,'compensation','2026-06-01T00:00:00.000Z')`,
    );
    await t.db.runAsync(
      `UPDATE kingdom_campaign SET highest_unlocked = 14,
         cleared_stages_json = '["eloria_forest_10","eloria_forest_12"]'`,
    );
    await t.db.runAsync(`UPDATE character_progress SET total_xp = 500, level = 6 WHERE id = 1`);
    await confirmUnlockHeroSkill(t.db, 'rodeur', 'rod_1');
    await confirmForgeCraft(t.db, 'eq_capuche_voyage');
    await confirmForgeUpgrade(t.db, 'eq_capuche_voyage', 0);
    await startCombat(t.db);
    await t.db.runAsync(
      `INSERT INTO goal_definitions (id, title, kind, unit, weight, status, template_id, sensitive, follow_without_xp, created_at, category_id)
       VALUES ('g19', 'Marche', 'duration', 'min', 1, 'active', 'sport_minutes', 0, 0, '2026-01-01T00:00:00.000Z', 'sport')`,
    );

    const fk0 = await t.db.getAllAsync(`PRAGMA foreign_key_check`);
    expect(fk0).toEqual([]);

    const goldBefore = await rpgRepo.getGoldBalance(t.db);
    const shardsBefore = (await rpgRepo.getCharacter(t.db)).shards;
    const progressBefore = await campaignRepo.getCampaignProgress(t.db);
    const debtBefore = Number(
      (await t.db.getFirstAsync<{ amount_owed: number }>(`SELECT amount_owed FROM gold_compensation_debt WHERE id = 'd19'`))
        ?.amount_owed,
    );

    const { manifest, data } = await exportBackupPayload(t.db, '0.2.0-preview.18-qa');
    expect(data.wallet_ledger?.length).toBeGreaterThan(0);
    expect(data.hero_skill_unlocks?.length).toBeGreaterThanOrEqual(1);
    expect(data.kingdom_combat?.length).toBeGreaterThan(0);
    expect(data.goal_definitions?.length).toBeGreaterThanOrEqual(1);

    const t2 = await openNodeSqliteDb();
    await importBackupPayload(t2.db, manifest as { format: string }, data);
    await migrate(t2.db);

    expect(await rpgRepo.getGoldBalance(t2.db)).toBe(goldBefore);
    expect((await rpgRepo.getCharacter(t2.db)).shards).toBe(shardsBefore);
    const progressAfter = await campaignRepo.getCampaignProgress(t2.db);
    expect(progressAfter.highestUnlocked).toBe(progressBefore.highestUnlocked);
    expect(progressAfter.clearedStageIds).toEqual(expect.arrayContaining(progressBefore.clearedStageIds));
    const debtAfter = Number(
      (await t2.db.getFirstAsync<{ amount_owed: number }>(`SELECT amount_owed FROM gold_compensation_debt WHERE id = 'd19'`))
        ?.amount_owed,
    );
    expect(debtAfter).toBe(debtBefore);
    const forge = await forgeEquipmentRepo.getForgedEquipment(t2.db, 'eq_capuche_voyage');
    expect(forge?.upgradeLevel).toBe(1);
    const skills = await t2.db.getAllAsync(`SELECT node_id FROM hero_skill_unlocks WHERE class_id = 'rodeur'`);
    expect(skills.map((r) => (r as { node_id: string }).node_id)).toContain('rod_1');

    const fk = await t2.db.getAllAsync(`PRAGMA foreign_key_check`);
    expect(fk).toEqual([]);
    t.close();
    t2.close();
  });
});