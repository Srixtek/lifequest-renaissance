import {
  confirmForgeCraft,
  confirmSellForgedEquipment,
} from '../domain/services/forgeEquipmentService';
import { confirmUnlockHeroSkill } from '../domain/services/heroSkillService';
import { craftCombatPotion } from '../domain/services/potionService';
import { campaignEndFeasibilitySummary } from '../domain/combat/campaignBalanceSim';
import { buildSkillBoard } from '../domain/services/heroSkillService';
import { exportBackupPayload, importBackupPayload } from '../domain/services/backupService';
import * as rpgRepo from '../data/db/repositories/rpgRepo';
import * as kingdomRepo from '../data/db/repositories/kingdomRepo';
import { migrate } from '../data/db/client';
import { nodeSqliteAvailable, openNodeSqliteDb, type TestDb } from './helpers/nodeSqliteDb';
import { SCREEN_ASSET_MAP } from '../data/content/kingdomAssets';

const suite = nodeSqliteAvailable() ? describe : describe.skip;

suite('V1-08D — Art of Eloria', () => {
  let t: TestDb;

  beforeEach(async () => {
    t = await openNodeSqliteDb();
    await rpgRepo.addGold(t.db, 900, 'seed', `test-gold-08d-${Date.now()}`, new Date().toISOString());
    await rpgRepo.addShards(t.db, 12, 'seed', `test-shards-08d-${Date.now()}`);
  });
  afterEach(() => t.close());

  test('migration 034 — potion_guard_turns sur kingdom_combat', async () => {
    const v = await t.db.getFirstAsync<{ version: number }>(`SELECT MAX(version) AS version FROM schema_migrations`);
    expect(Number(v?.version)).toBeGreaterThanOrEqual(34);
    const cols = await t.db.getAllAsync<{ name: string }>(`PRAGMA table_info(kingdom_combat)`);
    expect(cols.some((c) => c.name === 'potion_guard_turns')).toBe(true);
  });

  test('potions — éclats avant or, rollback or si éclats manquants', async () => {
    await t.db.runAsync(`UPDATE character_progress SET shards = 0`);
    const goldBefore = await rpgRepo.getGoldBalance(t.db);
    const shardBefore = (await rpgRepo.getCharacter(t.db)).shards;
    const r = await craftCombatPotion(t.db, 'potion_guard');
    expect(r.ok).toBe(false);
    expect(r.code).toBe('shards');
    expect(await rpgRepo.getGoldBalance(t.db)).toBe(goldBefore);
    expect((await rpgRepo.getCharacter(t.db)).shards).toBe(shardBefore);
  });

  test('potions — double confirm même clé (idempotence)', async () => {
    const nonce = 'pot-stable-08d';
    const a = await craftCombatPotion(t.db, 'potion_heal', nonce);
    expect(a.ok).toBe(true);
    const before = await rpgRepo.getGoldBalance(t.db);
    const b = await craftCombatPotion(t.db, 'potion_heal', nonce);
    expect(b.ok).toBe(true);
    expect(await rpgRepo.getGoldBalance(t.db)).toBe(before);
  });

  test('potion_guard_turns — roundtrip kingdom_combat', async () => {
    await kingdomRepo.ensureKingdomDefaults(t.db);
    const st = await kingdomRepo.getCombatState(t.db);
    const stamp = new Date().toISOString();
    await kingdomRepo.saveCombatState(t.db, {
      ...st,
      active: true,
      potionGuardTurns: 2,
      updatedAt: stamp,
    });
    const reloaded = await kingdomRepo.getCombatState(t.db);
    expect(reloaded.potionGuardTurns).toBe(2);
  });

  test('backup — hero_skill_unlocks restauré', async () => {
    await t.db.runAsync(`UPDATE character_progress SET total_xp = 500, level = 6 WHERE id = 1`);
    await confirmUnlockHeroSkill(t.db, 'rodeur', 'rod_1');
    const { manifest, data } = await exportBackupPayload(t.db);
    const t2 = await openNodeSqliteDb();
    await importBackupPayload(t2.db, manifest, data);
    const row = await t2.db.getFirstAsync(`SELECT node_id FROM hero_skill_unlocks WHERE class_id = 'rodeur'`);
    expect(row).toBeTruthy();
    t2.close();
  });

  test('revente — message lisible, 50 % cycle', async () => {
    const id = 'eq_dague_rustique';
    await confirmForgeCraft(t.db, id);
    const sell = await confirmSellForgedEquipment(t.db, id);
    expect(sell.ok).toBe(true);
    expect(sell.message).toMatch(/vendu/i);
    expect(sell.message).not.toMatch(/eq_/);
  });

  test('compétence — effet pénétration aligné arbre', () => {
    const board = buildSkillBoard('rodeur', 6, ['rod_1', 'rod_2']);
    expect(board.aggregatedEffect.penetrationBonus).toBeGreaterThan(0);
    const node = board.nodes.find((n) => n.id === 'rod_2');
    expect(node?.description).toMatch(/défense|perçant/i);
  });

  test('campagne — faisabilité paliers avancés', () => {
    const summary = campaignEndFeasibilitySummary();
    expect(summary.maxCleared).toBeGreaterThanOrEqual(15);
    for (const c of Object.keys(summary.byClass)) {
      expect(summary.byClass[c as keyof typeof summary.byClass]).toBeGreaterThanOrEqual(3);
    }
  });

  test('registre écran → asset défini', () => {
    expect(SCREEN_ASSET_MAP.kingdom.fighters).toMatch(/CombatFighterArt/);
    expect(SCREEN_ASSET_MAP.hero.portrait).toMatch(/HeroPortraitArt/);
  });

  test('legacy mig 033 puis 034 sans perte progression', async () => {
    const legacy = await openNodeSqliteDb(':memory:', 33);
    await legacy.db.runAsync(`UPDATE kingdom_campaign SET highest_unlocked = 15`);
    await confirmUnlockHeroSkill(legacy.db, 'sage', 'sag_1');
    await migrate(legacy.db);
    expect(
      Number((await legacy.db.getFirstAsync<{ version: number }>(`SELECT MAX(version) AS version FROM schema_migrations`))?.version),
    ).toBeGreaterThanOrEqual(34);
    const progress = await legacy.db.getFirstAsync<{ highest_unlocked: number }>(`SELECT highest_unlocked FROM kingdom_campaign`);
    expect(Number(progress?.highest_unlocked)).toBe(15);
    legacy.close();
  });
});