import {
  confirmForgeCraft,
  confirmSellForgedEquipment,
  equipForgeItem,
} from '../domain/services/forgeEquipmentService';
import { confirmUnlockHeroSkill, getHeroSkillBoard, buildSkillBoard } from '../domain/services/heroSkillService';
import { craftCombatPotion, potionStock } from '../domain/services/potionService';
import { grantMissingBossTrophies } from '../domain/services/campaignTrophyRetroService';
import { balanceReportForClasses } from '../domain/combat/campaignBalanceSim';
import {
  applyPlayerAction,
  createInitialCombat,
  ultimateReady,
  type CombatAction,
} from '../domain/combat/combatEngine';
import { ULTIMATE_GAUGE_COST } from '../data/content/heroSkillTree';
import * as rpgRepo from '../data/db/repositories/rpgRepo';
import * as campaignRepo from '../data/db/repositories/campaignRepo';
import { performCombatAction, startTrainingCombat } from '../domain/services/kingdomService';
import * as kingdomRepo from '../data/db/repositories/kingdomRepo';
import { migrate } from '../data/db/client';
import { nodeSqliteAvailable, openNodeSqliteDb, type TestDb } from './helpers/nodeSqliteDb';

const suite = nodeSqliteAvailable() ? describe : describe.skip;

suite('V1-08C — Hero Awakening', () => {
  let t: TestDb;

  beforeEach(async () => {
    t = await openNodeSqliteDb();
    await rpgRepo.addGold(t.db, 900, 'seed', `test-gold-08c-${Date.now()}`, new Date().toISOString());
  });
  afterEach(() => t.close());

  test('migration 033 — compétences + jauge ultime', async () => {
    const versions = await t.db.getAllAsync<{ version: number }>(`SELECT version FROM schema_migrations ORDER BY version`);
    expect(versions.map((v) => v.version).includes(33)).toBe(true);
    const cols = await t.db.getAllAsync<{ name: string }>(`PRAGMA table_info(kingdom_combat)`);
    expect(cols.some((c) => c.name === 'ultimate_gauge')).toBe(true);
    const skillTbl = await t.db.getFirstAsync<{ c: number }>(
      `SELECT COUNT(*) AS c FROM sqlite_master WHERE type='table' AND name='hero_skill_unlocks'`,
    );
    expect(Number(skillTbl?.c)).toBe(1);
  });

  test('legacy campagne palier 10 → débloque 11', async () => {
    const legacy = await openNodeSqliteDb(':memory:', 32);
  await legacy.db.runAsync(
      `UPDATE kingdom_campaign SET highest_unlocked = 10, cleared_stages_json = '["eloria_forest_10"]'`,
    );
    await migrate(legacy.db);
    const progress = await campaignRepo.getCampaignProgress(legacy.db);
    expect(progress.highestUnlocked).toBe(11);
    legacy.close();
    const beaten = campaignRepo.recordStageOutcome(
      await campaignRepo.getCampaignProgress(t.db),
      'eloria_forest_10',
      'victory',
      new Date().toISOString(),
    );
    expect(beaten.highestUnlocked).toBeGreaterThanOrEqual(11);
  });

  test('revente refusée si équipé', async () => {
    const id = 'eq_dague_rustique';
    await confirmForgeCraft(t.db, id);
    await equipForgeItem(t.db, id);
    const sell = await confirmSellForgedEquipment(t.db, id);
    expect(sell.ok).toBe(false);
    expect(sell.code).toBe('equipped');
  });

  test('arbre compétences — déblocage et effet combat', async () => {
    await t.db.runAsync(`UPDATE character_progress SET total_xp = 500, level = 6 WHERE id = 1`);
    let board = await getHeroSkillBoard(t.db, 'rodeur');
    expect(board.pointsBudget).toBeGreaterThanOrEqual(2);
    const unlock = await confirmUnlockHeroSkill(t.db, 'rodeur', 'rod_1');
    expect(unlock.ok).toBe(true);
    board = await getHeroSkillBoard(t.db, 'rodeur');
    const withEffects = buildSkillBoard('rodeur', 6, ['rod_1', 'rod_2', 'rod_3', 'rod_4', 'rod_5', 'rod_6']);
    expect(withEffects.ultimateUnlocked).toBe(true);
    expect(withEffects.aggregatedEffect.attackBonus).toBeGreaterThan(0);
  });

  test('ultime — jauge remplie et consommée', () => {
    const derived = {
      forgeLevel: 0,
      bastionLevel: 0,
      rempartsLevel: 0,
      trainingLevel: 0,
      classId: 'rodeur' as const,
      baseDamage: 5,
      skillModifiers: { ultimateUnlock: true },
    };
    let state = createInitialCombat(derived, 'thorn_guardian', undefined, 'rodeur');
    const actions: CombatAction[] = ['attack', 'attack', 'skill', 'defend', 'attack'];
    for (const a of actions) {
      if (state.outcome) break;
      state = applyPlayerAction(state, a, derived);
    }
    expect(state.ultimateGauge).toBeGreaterThan(0);
    state = { ...state, ultimateGauge: ULTIMATE_GAUGE_COST };
    expect(ultimateReady(state, derived)).toBe(true);
    state = applyPlayerAction(state, 'ultimate', derived);
    expect(state.ultimateGauge).toBeLessThan(ULTIMATE_GAUGE_COST);
  });

  test('potions — craft et limite entraînement simulé', async () => {
    const craft = await craftCombatPotion(t.db, 'potion_heal');
    expect(craft.ok).toBe(true);
    expect(await potionStock(t.db, 'potion_heal')).toBeGreaterThan(0);
    await kingdomRepo.setBuildingLevel(t.db, 'training', 1, new Date().toISOString());
    const start = await startTrainingCombat(t.db);
    expect(start.ok).toBe(true);
    const st = await kingdomRepo.getCombatState(t.db);
    for (let i = 0; i < 3; i += 1) {
      const r = await performCombatAction(t.db, 'potion_heal', st.turnNumber, st.updatedAt);
      expect(r.ok).toBe(true);
      const after = await kingdomRepo.getCombatState(t.db);
      if (after.outcome) break;
      st.turnNumber = after.turnNumber;
      st.updatedAt = after.updatedAt;
    }
    const limit = await performCombatAction(t.db, 'potion_heal', st.turnNumber, st.updatedAt);
    expect(limit.code).toBe('potion_limit');
  });

  test('trophées rétro boss vaincus', async () => {
    await t.db.runAsync(
      `UPDATE kingdom_campaign SET cleared_stages_json = '["eloria_forest_10","eloria_dunes_20"]', highest_unlocked = 21`,
    );
    const n = await grantMissingBossTrophies(t.db);
    expect(n).toBeGreaterThanOrEqual(1);
  });

  test('équilibrage paliers clés niveau 20', () => {
    const report = balanceReportForClasses(20);
    for (const classId of Object.keys(report)) {
      const row = report[classId as keyof typeof report]!;
      expect(row.cleared).toBeGreaterThanOrEqual(1);
      if (row.cleared >= 20) expect(row.milestones[20]).toBe(true);
    }
    const maxCleared = Math.max(...Object.values(report).map((r) => r.cleared));
    expect(maxCleared).toBeGreaterThanOrEqual(10);
  });
});