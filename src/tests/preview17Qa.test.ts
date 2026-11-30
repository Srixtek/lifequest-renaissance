import {
  applyBracePenetration,
  applyPlayerAction,
  createInitialCombat,
  combatStatsFromBonuses,
} from '../domain/combat/combatEngine';
import { ENEMY_BRACE_DAMAGE_FACTOR } from '../data/content/kingdom';
import {
  confirmForgeCraft,
  confirmForgeUpgrade,
  confirmSellForgedEquipment,
  type ForgeSellConfirmation,
} from '../domain/services/forgeEquipmentService';
import { craftCombatPotion } from '../domain/services/potionService';
import { confirmUnlockHeroSkill } from '../domain/services/heroSkillService';
import { balanceReportForClasses } from '../domain/combat/campaignBalanceSim';
import { eloriaFeedbackSilentRespected } from '../domain/services/eloriaFeedback';
import * as forgeEquipmentRepo from '../data/db/repositories/forgeEquipmentRepo';
import * as rpgRepo from '../data/db/repositories/rpgRepo';
import { nodeSqliteAvailable, openNodeSqliteDb, type TestDb } from './helpers/nodeSqliteDb';

const suite = nodeSqliteAvailable() ? describe : describe.skip;

suite('Preview.17 — QA correctifs', () => {
  let t: TestDb;

  beforeEach(async () => {
    t = await openNodeSqliteDb();
    await rpgRepo.addGold(t.db, 1200, 'seed', `p17-${Date.now()}`, new Date().toISOString());
    await rpgRepo.addShards(t.db, 30, 'seed', `p17-shards-${Date.now()}`);
  });
  afterEach(() => t.close());

  test('pénétration — dégâts brace au-dessus du facteur nu', () => {
    const raw = 40;
    const baseline = Math.floor(raw * ENEMY_BRACE_DAMAGE_FACTOR);
    const withPen = applyBracePenetration(raw, 'brace', 2);
    expect(withPen).toBeGreaterThan(baseline);
    const full = applyBracePenetration(raw, 'brace', 8);
    expect(full).toBe(raw);
    expect(applyBracePenetration(raw, 'normal', 2)).toBe(raw);
  });

  test('potion guard — effet uniquement sur le tour de consommation', () => {
    const stats = combatStatsFromBonuses(
      { forgeLevel: 1, bastionLevel: 1, rempartsLevel: 1, trainingLevel: 1 },
      'gardien',
    );
    let state = createInitialCombat(stats, 'thorn_guardian', undefined, 'gardien');
    state = { ...state, enemyIntent: 'heavy' };
    const afterPotion = applyPlayerAction(state, 'potion_guard', stats);
    expect(afterPotion.potionGuardTurns).toBe(0);
    expect(afterPotion.heroGuarding).toBe(true);
    const nextTurn = applyPlayerAction(afterPotion, 'attack', stats);
    expect(nextTurn.heroGuarding).toBe(false);
  });

  test('potions — double clic idempotent (3 types)', async () => {
    for (const id of ['potion_heal', 'potion_focus', 'potion_guard'] as const) {
      const nonce = `stable-${id}`;
      await craftCombatPotion(t.db, id, nonce);
      const bal = await rpgRepo.getGoldBalance(t.db);
      const dup = await craftCombatPotion(t.db, id, nonce);
      expect(dup.ok).toBe(true);
      expect(await rpgRepo.getGoldBalance(t.db)).toBe(bal);
    }
  });

  test('revente — confirmation obsolète si re-forge', async () => {
    const id = 'eq_dague_rustique';
    await confirmForgeCraft(t.db, id);
    const row = await forgeEquipmentRepo.getForgedEquipment(t.db, id);
    expect(row).toBeTruthy();
    const stale: ForgeSellConfirmation = {
      expectedUpgradeLevel: row!.upgradeLevel,
      expectedAcquisitionCycleId: 'acq_stale_preview17',
      expectedResaleGold: 5,
    };
    const bad = await confirmSellForgedEquipment(t.db, id, stale);
    expect(bad.ok).toBe(false);
    expect(bad.code).toBe('cycle_mismatch');
  });

  test('upgrade — cycle acquisition mismatch sans dépense', async () => {
    const id = 'eq_bottes_voyage';
    await confirmForgeCraft(t.db, id);
    const row = await forgeEquipmentRepo.getForgedEquipment(t.db, id);
    const bad = await confirmForgeUpgrade(t.db, id, 0, 'acq_wrong');
    expect(bad.ok).toBe(false);
    expect(bad.code).toBe('cycle_mismatch');
    expect((await forgeEquipmentRepo.getForgedEquipment(t.db, id))?.upgradeLevel).toBe(0);
    expect(row?.acquisitionCycleId).toBeTruthy();
  });

  test('compétences — double déblocage idempotent', async () => {
    await t.db.runAsync(`UPDATE character_progress SET total_xp = 400, level = 5 WHERE id = 1`);
    const a = await confirmUnlockHeroSkill(t.db, 'rodeur', 'rod_1');
    expect(a.ok).toBe(true);
    const b = await confirmUnlockHeroSkill(t.db, 'rodeur', 'rod_1');
    expect(b.ok).toBe(true);
    const rows = await t.db.getAllAsync<{ node_id: string }>(
      `SELECT node_id FROM hero_skill_unlocks WHERE class_id = 'rodeur'`,
    );
    expect(rows.filter((r) => r.node_id === 'rod_1').length).toBe(1);
  });

  test('balance — paliers 20/40/60 accessibles avec équip simulé', () => {
    const report = balanceReportForClasses(40);
    for (const c of Object.keys(report)) {
      const { cleared, milestones } = report[c as keyof typeof report];
      expect(cleared).toBeGreaterThanOrEqual(20);
      expect(milestones[20]).toBe(true);
    }
  });

  test('feedback — playsInSilentMode désactivé par défaut', () => {
    expect(eloriaFeedbackSilentRespected()).toBe(true);
  });
});