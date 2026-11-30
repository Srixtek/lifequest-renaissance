import {
  ELORIA_CAMPAIGN_STAGES,
  stageByNumber,
} from '../data/content/eloriaCampaign';
import * as campaignRepo from '../data/db/repositories/campaignRepo';
import * as rpgRepo from '../data/db/repositories/rpgRepo';
import { applyPlayerAction, createInitialCombat } from '../domain/combat/combatEngine';
import { getKingdomView, startCampaignCombat, performCombatAction } from '../domain/services/kingdomService';
import { HERO_BASE_DAMAGE } from '../data/content/kingdom';
import type { ClassId } from '../domain/models/types';
import { nodeSqliteAvailable, openNodeSqliteDb, type TestDb } from './helpers/nodeSqliteDb';

const suite = nodeSqliteAvailable() ? describe : describe.skip;

async function winFast(t: TestDb, stageId: string, classId: ClassId = 'sage') {
  await t.db.runAsync(`UPDATE profiles SET class_id = ?`, classId);
  await startCampaignCombat(t.db, stageId);
  let view = await getKingdomView(t.db);
  const stats = { baseDamage: HERO_BASE_DAMAGE, forgeLevel: 2, classId };
  let guard = 0;
  while (!view.combat.outcome && guard < 96) {
    const s = view.combat;
    let action: 'attack' | 'defend' | 'skill' = 'attack';
    if (s.enemyIntent === 'heavy') action = 'defend';
    await performCombatAction(t.db, action, s.turnNumber, s.updatedAt);
    view = await getKingdomView(t.db);
    guard += 1;
    if (guard > 90) {
      let state = createInitialCombat(2, view.combat.enemyId as any, undefined, classId);
      state = applyPlayerAction(state, 'attack', stats);
      if (state.outcome) break;
    }
  }
  expect(view.combat.outcome).toBe('victory');
}

suite('Preview.16 — campagne Eloria', () => {
  let t: TestDb;
  beforeEach(async () => {
    t = await openNodeSqliteDb();
  });
  afterEach(() => t.close());

  test('palier 9 pas boss — palier 10 boss, région 1 complète à 100', async () => {
    const s9 = stageByNumber(9)!;
    const s10 = stageByNumber(10)!;
    expect(s9.archetype).not.toBe('boss');
    expect(s10.archetype).toBe('boss');
    await t.db.runAsync(
      `UPDATE kingdom_campaign SET highest_unlocked = 100, cleared_stages_json = ?`,
      JSON.stringify(ELORIA_CAMPAIGN_STAGES.map((s) => s.id)),
    );
    const view = await getKingdomView(t.db);
    const stage9 = view.campaign.stages.find((s) => s.number === 9)!;
    const stage10 = view.campaign.stages.find((s) => s.number === 10)!;
    expect(stage9.isBoss).toBe(false);
    expect(stage10.isBoss).toBe(true);
    expect(view.campaign.regions[0]?.cleared).toBe(true);
  });

  test('firstWinGold affiché — victoire campagne sans or de farm', async () => {
    const stage = stageByNumber(1)!;
    const board = campaignRepo.buildStageBoard(await campaignRepo.getCampaignProgress(t.db));
    const row = board.find((s) => s.stageId === stage.id)!;
    expect(row.firstWinGold).toBeGreaterThan(0);
    const gold0 = await rpgRepo.getGoldBalance(t.db);
    await winFast(t, stage.id);
    const gold1 = await rpgRepo.getGoldBalance(t.db);
    expect(gold1).toBe(gold0);
    const progress = await campaignRepo.getCampaignProgress(t.db);
    expect(progress.highestUnlocked).toBe(2);
  });

  test('vaincre palier 10 débloque 11 sans victoire simulée', async () => {
    await t.db.runAsync(`UPDATE kingdom_campaign SET highest_unlocked = 10`);
    const s10 = stageByNumber(10)!;
    await winFast(t, s10.id, 'sage');
    const progress = await campaignRepo.getCampaignProgress(t.db);
    expect(progress.highestUnlocked).toBeGreaterThanOrEqual(11);
    expect(progress.clearedStageIds).toContain(s10.id);
  });

  test('balance — paliers 1,10,20,40,60,80,90,100 simulés (sage / forge 0–2)', () => {
    const nums = [1, 10, 20, 40, 60, 80, 90, 100];
    const mustWin = new Set([1, 10]);
    for (const n of nums) {
      const stage = stageByNumber(n)!;
      const forge = n >= 50 ? 2 : n >= 20 ? 1 : 0;
      let state = createInitialCombat({ forgeLevel: forge, bastionLevel: 0, rempartsLevel: 0, trainingLevel: 0 }, stage.enemyId as any, undefined, 'sage');
      const stats = { baseDamage: HERO_BASE_DAMAGE, forgeLevel: forge, classId: 'sage' as const };
      let guard = 0;
      while (!state.outcome && guard < 120) {
        const action = state.enemyIntent === 'heavy' ? 'defend' : 'attack';
        state = applyPlayerAction(state, action, stats);
        guard += 1;
      }
      expect(state.turnNumber).toBeGreaterThan(1);
      if (mustWin.has(n)) expect(state.outcome).toBe('victory');
    }
  });
});