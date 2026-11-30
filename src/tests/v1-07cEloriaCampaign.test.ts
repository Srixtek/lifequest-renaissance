import {
  CAMPAIGN_ENEMY_DEFS,
  ELORIA_CAMPAIGN_MAX_STAGE,
  ELORIA_CAMPAIGN_STAGES,
  ELORIA_REGIONS,
  stageByNumber,
} from '../data/content/eloriaCampaign';
import { applyPlayerAction, createInitialCombat, skillAffordable } from '../domain/combat/combatEngine';
import { FORGE_EQUIPMENT_BY_ID } from '../data/content/forgeEquipmentCatalog';
import { confirmForgeCraft } from '../domain/services/forgeEquipmentService';
import { compensateAndReleaseEvidence } from '../domain/services/economyCompensationService';
import { creditRealActionBase } from '../domain/services/realActionRewardService';
import { exportBackupPayload, importBackupPayload } from '../domain/services/backupService';
import { getKingdomView } from '../domain/services/kingdomService';
import { HERO_BASE_DAMAGE } from '../data/content/kingdom';
import type { ClassId } from '../domain/models/types';
import * as rpgRepo from '../data/db/repositories/rpgRepo';
import { nodeSqliteAvailable, openNodeSqliteDb, type TestDb } from './helpers/nodeSqliteDb';

const suite = nodeSqliteAvailable() ? describe : describe.skip;

function tactical(classId: ClassId, state: ReturnType<typeof createInitialCombat>) {
  const stats = { baseDamage: HERO_BASE_DAMAGE, forgeLevel: 2, classId };
  if (classId === 'sage') {
    if (state.enemyIntent === 'heavy') return applyPlayerAction(state, 'defend', stats);
    if (skillAffordable(state) && state.heroHp <= 18) return applyPlayerAction(state, 'skill', stats);
    return applyPlayerAction(state, 'attack', stats);
  }
  if (state.enemyIntent === 'heavy') {
    if (classId === 'gardien' && skillAffordable(state)) return applyPlayerAction(state, 'skill', stats);
    return applyPlayerAction(state, 'defend', stats);
  }
  if ((classId === 'rodeur' || classId === 'artisan') && skillAffordable(state)) {
    return applyPlayerAction(state, 'skill', stats);
  }
  if (state.concentration < 2 && state.enemyIntent !== 'normal') {
    return applyPlayerAction(state, 'defend', stats);
  }
  return applyPlayerAction(state, 'attack', stats);
}

suite('V1-07C — Cent Épreuves d’Eloria', () => {
  let t: TestDb;
  beforeEach(async () => {
    t = await openNodeSqliteDb();
  });
  afterEach(() => t.close());

  test('migration 031 — highest_unlocked jusqu’à 100', async () => {
    const v = await t.db.getFirstAsync(`SELECT version FROM schema_migrations WHERE version = 31`);
    expect(v).toBeTruthy();
    await t.db.runAsync(`UPDATE kingdom_campaign SET highest_unlocked = 100`);
    const row = await t.db.getFirstAsync<{ highest_unlocked: number }>(`SELECT highest_unlocked FROM kingdom_campaign`);
    expect(row?.highest_unlocked).toBe(100);
  });

  test('contenu — 10 régions × 10 paliers, 10 boss distincts', () => {
    expect(ELORIA_REGIONS).toHaveLength(10);
    expect(ELORIA_CAMPAIGN_STAGES).toHaveLength(ELORIA_CAMPAIGN_MAX_STAGE);
    const bosses = ELORIA_CAMPAIGN_STAGES.filter((s) => s.number % 10 === 0);
    expect(bosses).toHaveLength(10);
    const bossEnemyIds = new Set(bosses.map((b) => b.enemyId));
    expect(bossEnemyIds.size).toBe(10);
    for (const id of bossEnemyIds) {
      expect(CAMPAIGN_ENEMY_DEFS[id]?.bossPhaseShift).toBeDefined();
    }
  });

  test('legacy — paliers forêt 1–10 inchangés', () => {
    const legacy = ELORIA_CAMPAIGN_STAGES.filter((s) => s.number <= 10);
    expect(legacy.every((s) => s.id.startsWith('eloria_forest_'))).toBe(true);
    expect(stageByNumber(10)?.enemyId).toBe('forest_mist_sovereign');
  });

  test('forge — craft bloqué sans palier campagne', async () => {
    await rpgRepo.addGold(t.db, 500, 'seed', '07c-gold', new Date().toISOString());
    await rpgRepo.addShards(t.db, 20, 'seed', '07c-shards');
    const gated = await confirmForgeCraft(t.db, 'eq_arc_brume');
    expect(gated.ok).toBe(false);
    expect(gated.code).toBe('campaign');
    await t.db.runAsync(`UPDATE kingdom_campaign SET highest_unlocked = 20`);
    await t.db.runAsync(`UPDATE kingdom_buildings SET level = 1 WHERE building_id = 'forge'`);
    const ok = await confirmForgeCraft(t.db, 'eq_arc_brume');
    expect(ok.ok).toBe(true);
  });

  test('forge — rollback or si éclats insuffisants après dépense', async () => {
    await rpgRepo.addGold(t.db, 20, 'seed', '07c-gold2', new Date().toISOString());
    await t.db.runAsync(`UPDATE character_progress SET shards = 0`);
    const before = await rpgRepo.getGoldBalance(t.db);
    const r = await confirmForgeCraft(t.db, 'eq_epee_bastion');
    expect(r.ok).toBe(false);
    expect(await rpgRepo.getGoldBalance(t.db)).toBe(before);
  });

  test('backup — forged_equipment restauré', async () => {
    await rpgRepo.addGold(t.db, 50, 'seed', '07c-bk', new Date().toISOString());
    await confirmForgeCraft(t.db, 'eq_dague_rustique');
    const { manifest, data } = await exportBackupPayload(t.db);
    const t2 = await openNodeSqliteDb();
    try {
      await importBackupPayload(t2.db, manifest, data);
      const row = await t2.db.getFirstAsync(`SELECT catalog_id FROM forged_equipment WHERE catalog_id = 'eq_dague_rustique'`);
      expect(row).toBeTruthy();
    } finally {
      t2.close();
    }
  });

  test('economy — legacy weekly share via compensation sans export', async () => {
    const inst = 'wqi_07c';
    const ev = 'sport_session:07c';
    await t.db.runAsync(
      `INSERT INTO quest_evidence_allocations (id, evidence_key, evidence_group, instance_id, source, claimed_at, weekly_bonus_share)
       VALUES ('qa07c', ?, 'g', ?, 'sport', '2026-03-11T09:00:00.000Z', NULL)`,
      ev,
      inst,
    );
    await creditRealActionBase(
      t.db,
      {
        evidenceKey: ev,
        evidenceGroup: ev,
        source: 'sport',
        actionKind: 'sport_achieved',
        occurredAt: '2026-03-11T09:00:00.000Z',
      },
      new Date('2026-03-11T09:00:00.000Z'),
    );
    await rpgRepo.addGold(t.db, 10, 'hebdo', `real-action:bonus:weekly:${inst}`, '2026-03-11T10:00:00.000Z');
    const before = await rpgRepo.getGoldBalance(t.db);
    const rev = await compensateAndReleaseEvidence(t.db, ev, 'test', new Date('2026-03-11T11:00:00.000Z'));
    expect(rev.reversedGold).toBeGreaterThan(0);
    expect(await rpgRepo.getGoldBalance(t.db)).toBeLessThan(before);
  });

  test('vue royaume — régions campagne exposées', async () => {
    const view = await getKingdomView(t.db);
    expect(view.campaign.regions).toHaveLength(10);
    expect(view.campaign.stages).toHaveLength(100);
  });

  test('balance — forêt boss 10 (sage)', () => {
    const stage = stageByNumber(10)!;
    let state = createInitialCombat({ forgeLevel: 0, bastionLevel: 0, rempartsLevel: 0, trainingLevel: 0 }, stage.enemyId as any, undefined, 'sage');
    let guard = 0;
    while (!state.outcome && guard < 80) {
      state = tactical('sage', state);
      guard += 1;
    }
    expect(state.outcome).toBe('victory');
  });

  test('balance — 10 boss phases distinctes + moteur boss 50', () => {
    const bosses = ELORIA_CAMPAIGN_STAGES.filter((s) => s.number % 10 === 0);
    const ratios = bosses.map((b) => CAMPAIGN_ENEMY_DEFS[b.enemyId]?.bossPhaseShift?.hpRatio);
    expect(new Set(ratios).size).toBeGreaterThanOrEqual(8);
    const mid = stageByNumber(50)!;
    let state = createInitialCombat({ forgeLevel: 1, bastionLevel: 1, rempartsLevel: 1, trainingLevel: 1 }, mid.enemyId as any, undefined, 'rodeur');
    for (let t = 0; t < 24 && !state.outcome; t += 1) {
      state = tactical('rodeur', state);
    }
    expect(state.turnNumber).toBeGreaterThan(1);
    expect(state.log.length).toBeGreaterThan(2);
  });

  test('gated recipes count', () => {
    const gated = Object.values(FORGE_EQUIPMENT_BY_ID).filter((d) => (d.minCampaignStage ?? 0) > 0);
    expect(gated.length).toBeGreaterThanOrEqual(6);
    expect(gated.length).toBeLessThanOrEqual(18);
  });
});