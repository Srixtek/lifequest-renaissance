import { createInitialCombat, combatStatsFromBonuses } from '../domain/combat/combatEngine';
import { HERO_BASE_HP } from '../data/content/kingdom';
import * as rpgRepo from '../data/db/repositories/rpgRepo';
import * as kingdomRepo from '../data/db/repositories/kingdomRepo';
import {
  confirmBuildingUpgrade,
  confirmForgeUpgrade,
  getKingdomCombatBonuses,
  getKingdomView,
} from '../domain/services/kingdomService';
import { KINGDOM_BUILDING_IDS, BUILDING_UPGRADE_COST } from '../data/content/kingdomBuildings';
import { nodeSqliteAvailable, openNodeSqliteDb, type TestDb } from './helpers/nodeSqliteDb';

const suite = nodeSqliteAvailable() ? describe : describe.skip;

async function seedGold(t: TestDb, amount: number) {
  await rpgRepo.addGold(t.db, amount, 'test', `test-gold-${amount}-${Date.now()}`);
}

suite('V1-07A — fondations royaume', () => {
  let t: TestDb;
  beforeEach(async () => {
    t = await openNodeSqliteDb();
  });
  afterEach(() => t.close());

  test('migration 029 — quatre bâtiments catalogués', async () => {
    const rows = await t.db.getAllAsync<{ building_id: string; level: number }>(
      `SELECT building_id, level FROM kingdom_buildings ORDER BY building_id`,
    );
    const ids = rows.map((r) => r.building_id);
    expect(ids).toEqual(expect.arrayContaining([...KINGDOM_BUILDING_IDS]));
    expect(rows.find((r) => r.building_id === 'forge')?.level).toBe(0);
  });

  test('forge L2 préservée — coûts et dégâts', async () => {
    await seedGold(t, 50);
    expect((await confirmForgeUpgrade(t.db, 0)).ok).toBe(true);
    expect((await confirmForgeUpgrade(t.db, 1)).ok).toBe(true);
    expect((await kingdomRepo.getForgeLevel(t.db)).level).toBe(2);
    const bonuses = await getKingdomCombatBonuses(t.db);
    expect(bonuses.forgeLevel).toBe(2);
    const stats = combatStatsFromBonuses(bonuses, 'rodeur');
    expect(stats.forgeLevel).toBe(2);
  });

  test('dépense atomique — or insuffisant', async () => {
    const r = await confirmBuildingUpgrade(t.db, 'bastion', 0);
    expect(r.ok).toBe(false);
    expect(r.code).toBe('insufficient');
    expect((await kingdomRepo.getBuildingLevel(t.db, 'bastion')).level).toBe(0);
  });

  test('bonus combat centralisés — bastion PV, training concentration', async () => {
    await kingdomRepo.setBuildingLevel(t.db, 'bastion', 2, new Date().toISOString());
    await kingdomRepo.setBuildingLevel(t.db, 'training', 1, new Date().toISOString());
    const bonuses = await getKingdomCombatBonuses(t.db);
    const snap = createInitialCombat(bonuses);
    expect(snap.heroHpMax).toBe(HERO_BASE_HP + 4);
    expect(snap.concentration).toBeGreaterThan(1);
  });

  test('pas de crédit or sur upgrade', async () => {
    await seedGold(t, 30);
    const before = await rpgRepo.getGoldBalance(t.db);
    await confirmBuildingUpgrade(t.db, 'remparts', 0);
    const after = await rpgRepo.getGoldBalance(t.db);
    expect(after).toBeLessThan(before);
    expect(after).toBeGreaterThanOrEqual(0);
  });

  test('vue royaume expose la matrice bâtiments', async () => {
    const view = await getKingdomView(t.db);
    expect(view.buildings.length).toBe(4);
    const forge = view.buildings.find((b) => b.id === 'forge');
    expect(forge?.upgradeCost).toBe(BUILDING_UPGRADE_COST[1]);
  });
});