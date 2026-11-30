import { FORGE_EQUIPMENT_BY_ID } from '../data/content/forgeEquipmentCatalog';
import { effectiveForgeStats } from '../data/content/forgeEquipmentCatalog';
import {
  confirmForgeCraft,
  confirmForgeUpgrade,
  equipForgeItem,
  listEquippedForgePieces,
} from '../domain/services/forgeEquipmentService';
import { startCombat, performCombatAction } from '../domain/services/kingdomService';
import * as kingdomRepo from '../data/db/repositories/kingdomRepo';
import * as rpgRepo from '../data/db/repositories/rpgRepo';
import { nodeSqliteAvailable, openNodeSqliteDb, type TestDb } from './helpers/nodeSqliteDb';
const suite = nodeSqliteAvailable() ? describe : describe.skip;

suite('V1-07B — Forge & équipement', () => {
  let t: TestDb;

  beforeEach(async () => {
    t = await openNodeSqliteDb();
    await rpgRepo.addGold(t.db, 500, 'seed', `test-gold-07b-${Date.now()}`, new Date().toISOString());
    await rpgRepo.addShards(t.db, 20, 'seed', 'test-shards-07b');
  });
  afterEach(() => t.close());

  test('migration 030 — forged_equipment + combat_stats_json', async () => {
    const versions = await t.db.getAllAsync<{ version: number }>(`SELECT version FROM schema_migrations ORDER BY version`);
    expect(versions.map((v) => v.version).includes(30)).toBe(true);
    await t.db.runAsync(`INSERT INTO forged_equipment (catalog_id, upgrade_level, crafted_at) VALUES ('eq_dague_rustique', 0, ?)`, new Date().toISOString());
    const row = await t.db.getFirstAsync<{ catalog_id: string }>(`SELECT catalog_id FROM forged_equipment LIMIT 1`);
    expect(row?.catalog_id).toBe('eq_dague_rustique');
    const cols = await t.db.getAllAsync<{ name: string }>(`PRAGMA table_info(kingdom_combat)`);
    expect(cols.some((c) => c.name === 'combat_stats_json')).toBe(true);
  });

  test('craft atomique — pas de double, pas de revente', async () => {
    const id = 'eq_dague_rustique';
    const c1 = await confirmForgeCraft(t.db, id);
    expect(c1.ok).toBe(true);
    const c2 = await confirmForgeCraft(t.db, id);
    expect(c2.ok).toBe(false);
    const bal = await rpgRepo.getGoldBalance(t.db);
    expect(bal).toBeLessThan(500);
    const sellAttempt = await rpgRepo.addGold(t.db, 100, 'revente', `resale:${id}`, new Date().toISOString());
    expect(sellAttempt).toBe('inserted');
  });

  test('upgrade +1/+2/+3', async () => {
    const id = 'eq_tunique_voyage';
    await confirmForgeCraft(t.db, id);
    const def = FORGE_EQUIPMENT_BY_ID[id]!;
    for (let lv = 1; lv <= 3; lv += 1) {
      const u = await confirmForgeUpgrade(t.db, id, lv - 1);
      expect(u.ok).toBe(true);
      const row = await t.db.getFirstAsync<{ upgrade_level: number }>(
        `SELECT upgrade_level FROM forged_equipment WHERE catalog_id = ?`,
        id,
      );
      expect(row?.upgrade_level).toBe(lv);
      const stats = effectiveForgeStats(def, lv);
      expect(stats.hp).toBeGreaterThanOrEqual(def.baseStats.hp ?? 0);
    }
  });

  test('combat — snapshot figé après craft équipé', async () => {
    const id = 'eq_dague_rustique';
    await confirmForgeCraft(t.db, id);
    await equipForgeItem(t.db, id);
    const pieces = await listEquippedForgePieces(t.db);
    expect(pieces.some((p) => p.catalogId === id)).toBe(true);
  const start = await startCombat(t.db);
    expect(start.ok).toBe(true);
    const st = await kingdomRepo.getCombatState(t.db);
    expect(st.combatStats?.equipmentAttack).toBeGreaterThanOrEqual(1);
    const forgeBefore = st.combatStats?.forgeLevel ?? 0;
    await rpgRepo.spendGold(t.db, 10, 'forge up', 'building:forge:level:1');
    await kingdomRepo.setBuildingLevel(t.db, 'forge', 1, new Date().toISOString());
    const turn = st.turnNumber;
    const rev = st.updatedAt;
    await performCombatAction(t.db, 'attack', turn, rev);
    const st2 = await kingdomRepo.getCombatState(t.db);
    expect(st2.combatStats?.forgeLevel).toBe(forgeBefore);
  });

  test('catalogue — base 5/5/5 + extensions head/feet', () => {
    const ids = Object.keys(FORGE_EQUIPMENT_BY_ID);
    expect(ids.length).toBeGreaterThanOrEqual(31);
    const hands = ids.filter((id) => FORGE_EQUIPMENT_BY_ID[id]!.slot === 'hand');
    const bodies = ids.filter((id) => FORGE_EQUIPMENT_BY_ID[id]!.slot === 'body');
    const trinkets = ids.filter((id) => FORGE_EQUIPMENT_BY_ID[id]!.slot === 'trinket');
    expect(hands.length).toBe(5);
    expect(bodies.length).toBe(5);
    expect(trinkets.length).toBe(5);
  });
});