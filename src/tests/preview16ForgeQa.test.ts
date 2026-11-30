import {
  confirmForgeCraft,
  confirmForgeUpgrade,
} from '../domain/services/forgeEquipmentService';
import * as forgeEquipmentRepo from '../data/db/repositories/forgeEquipmentRepo';
import * as rpgRepo from '../data/db/repositories/rpgRepo';
import { nodeSqliteAvailable, openNodeSqliteDb, type TestDb } from './helpers/nodeSqliteDb';

const suite = nodeSqliteAvailable() ? describe : describe.skip;

suite('Preview.16 — forge équipement', () => {
  let t: TestDb;
  beforeEach(async () => {
    t = await openNodeSqliteDb();
    await rpgRepo.addGold(t.db, 500, 'seed', `p16-gold-${Date.now()}`, new Date().toISOString());
    await rpgRepo.addShards(t.db, 20, 'seed', 'p16-shards');
  });
  afterEach(() => t.close());

  test('upgrade — expectedCurrentLevel mismatch sans dépense', async () => {
    const id = 'eq_tunique_voyage';
    await confirmForgeCraft(t.db, id);
    const bad = await confirmForgeUpgrade(t.db, id, 1);
    expect(bad.ok).toBe(false);
    expect(bad.code).toBe('level_mismatch');
    const row = await forgeEquipmentRepo.getForgedEquipment(t.db, id);
    expect(row?.upgradeLevel).toBe(0);
  });

  test('upgrade — double clic +0→+1 un seul débit', async () => {
    const id = 'eq_tunique_voyage';
    await confirmForgeCraft(t.db, id);
    const bal0 = await rpgRepo.getGoldBalance(t.db);
    const u1 = await confirmForgeUpgrade(t.db, id, 0);
    expect(u1.ok).toBe(true);
    const stale = await confirmForgeUpgrade(t.db, id, 0);
    expect(stale.ok).toBe(false);
    expect(stale.code).toBe('level_mismatch');
    const row = await forgeEquipmentRepo.getForgedEquipment(t.db, id);
    expect(row?.upgradeLevel).toBe(1);
    expect(await rpgRepo.getGoldBalance(t.db)).toBeLessThan(bal0);
    const u2 = await confirmForgeUpgrade(t.db, id, 1);
    expect(u2.ok).toBe(true);
    expect((await forgeEquipmentRepo.getForgedEquipment(t.db, id))?.upgradeLevel).toBe(2);
  });

  test('craft — rollback or si éclats manquants après débit', async () => {
    await rpgRepo.addGold(t.db, 20, 'seed', 'p16-gold2', new Date().toISOString());
    await t.db.runAsync(`UPDATE character_progress SET shards = 0`);
    const before = await rpgRepo.getGoldBalance(t.db);
    const r = await confirmForgeCraft(t.db, 'eq_epee_bastion');
    expect(r.ok).toBe(false);
    expect(await rpgRepo.getGoldBalance(t.db)).toBe(before);
  });
});