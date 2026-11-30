import {
  confirmForgeCraft,
  confirmSellForgedEquipment,
  toggleForgedProtected,
} from '../domain/services/forgeEquipmentService';
import * as forgeEquipmentRepo from '../data/db/repositories/forgeEquipmentRepo';
import * as rpgRepo from '../data/db/repositories/rpgRepo';
import { forgeSellKey } from '../data/content/forgeEquipmentCatalog';
import { nodeSqliteAvailable, openNodeSqliteDb, type TestDb } from './helpers/nodeSqliteDb';

const suite = nodeSqliteAvailable() ? describe : describe.skip;

suite('V1-08A — Hero Reborn', () => {
  let t: TestDb;

  beforeEach(async () => {
    t = await openNodeSqliteDb();
    await rpgRepo.addGold(t.db, 500, 'seed', `test-gold-08a-${Date.now()}`, new Date().toISOString());
  });
  afterEach(() => t.close());

  test('migration 032 — slots head/feet + colonnes forged', async () => {
    const versions = await t.db.getAllAsync<{ version: number }>(`SELECT version FROM schema_migrations ORDER BY version`);
    expect(versions.map((v) => v.version).includes(32)).toBe(true);
    const slots = await t.db.getAllAsync<{ slot: string }>(`SELECT slot FROM equipment_slots ORDER BY slot`);
    const names = slots.map((s) => s.slot);
    expect(names).toContain('head');
    expect(names).toContain('feet');
    const cols = await t.db.getAllAsync<{ name: string }>(`PRAGMA table_info(forged_equipment)`);
    expect(cols.some((c) => c.name === 'acquisition_cycle_id')).toBe(true);
    expect(cols.some((c) => c.name === 'is_favorite')).toBe(true);
  });

  test('craft assigne acquisition_cycle_id unique', async () => {
    const id = 'eq_capuche_voyage';
    const c1 = await confirmForgeCraft(t.db, id);
    expect(c1.ok).toBe(true);
    const row = await forgeEquipmentRepo.getForgedEquipment(t.db, id);
    expect(row?.acquisitionCycleId).toMatch(/^acq_/);
  });

  test('revente atomique — ledger + suppression ligne', async () => {
    const id = 'eq_bottes_voyage';
    await confirmForgeCraft(t.db, id);
    const row = await forgeEquipmentRepo.getForgedEquipment(t.db, id);
    expect(row).toBeTruthy();
    const before = await rpgRepo.getGoldBalance(t.db);
    const sell = await confirmSellForgedEquipment(t.db, id);
    expect(sell.ok).toBe(true);
    const after = await rpgRepo.getGoldBalance(t.db);
    expect(after).toBeGreaterThan(before);
    const gone = await forgeEquipmentRepo.getForgedEquipment(t.db, id);
    expect(gone).toBeNull();
    const key = forgeSellKey(row!.acquisitionCycleId);
    const led = await t.db.getFirstAsync<{ amount: number }>(
      `SELECT amount FROM wallet_ledger WHERE idempotency_key = ?`,
      key,
    );
    expect(led?.amount).toBeGreaterThan(0);
    const sell2 = await confirmSellForgedEquipment(t.db, id);
    expect(sell2.ok).toBe(false);
  });

  test('protection bloque la revente', async () => {
    const id = 'eq_souliers_brume';
    await confirmForgeCraft(t.db, id);
    await toggleForgedProtected(t.db, id);
    const sell = await confirmSellForgedEquipment(t.db, id);
    expect(sell.ok).toBe(false);
    expect(sell.code).toBe('protected');
  });

  test('catalogue — 16 pièces head/feet', () => {
    const { FORGE_EQUIPMENT_BY_ID } = require('../data/content/forgeEquipmentCatalog');
    const ids = Object.keys(FORGE_EQUIPMENT_BY_ID);
    expect(ids.length).toBeGreaterThanOrEqual(31);
    const heads = ids.filter((id: string) => FORGE_EQUIPMENT_BY_ID[id]!.slot === 'head');
    const feet = ids.filter((id: string) => FORGE_EQUIPMENT_BY_ID[id]!.slot === 'feet');
    expect(heads.length).toBe(8);
    expect(feet.length).toBe(8);
  });
});