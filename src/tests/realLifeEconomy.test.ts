import {
  PLAYABLE_RENEWABLE_TEMPLATES,
  RENEWABLE_TEMPLATES,
  isInternalEconomyProof,
} from '../data/content/renewableQuestTemplates';
import { campaignFirstWinKey } from '../data/content/eloriaCampaign';
import { exportBackupPayload, importBackupPayload } from '../domain/services/backupService';
import {
  getKingdomView,
  performCombatAction,
  startCampaignCombat,
  startCombat,
} from '../domain/services/kingdomService';
import { THORN_GUARDIAN_ID } from '../data/content/kingdom';
import * as rpgRepo from '../data/db/repositories/rpgRepo';
import * as renewableQuestRepo from '../data/db/repositories/renewableQuestRepo';
import { createId } from '../utils/id';
import {
  acceptRenewableQuest,
  claimRenewableQuest,
  getRenewableQuestBoard,
} from '../domain/services/renewableQuestService';
import { acceptDailyQuest, getDailyQuestBlock } from '../domain/services/dailyQuestService';
import { addCall, addContact } from '../domain/services/prochesTrackerService';
import { skillAffordable } from '../domain/combat/combatEngine';
import { nodeSqliteAvailable, openNodeSqliteDb, type TestDb } from './helpers/nodeSqliteDb';

const HAS_SQLITE = nodeSqliteAvailable();
const suite = HAS_SQLITE ? describe : describe.skip;

async function winCampaignStage(t: TestDb, stageId: string) {
  await startCampaignCombat(t.db, stageId);
  let view = await getKingdomView(t.db);
  let guard = 0;
  while (!view.combat.outcome && guard < 50) {
    const s = view.combat;
    let act: 'attack' | 'defend' | 'skill' = 'attack';
    if (s.enemyIntent === 'heavy') act = 'defend';
    else if (skillAffordable(s)) act = 'skill';
    await performCombatAction(t.db, act, s.turnNumber, s.updatedAt);
    view = await getKingdomView(t.db);
    guard += 1;
  }
  return view;
}

async function winArena(t: TestDb) {
  await startCombat(t.db, THORN_GUARDIAN_ID);
  let view = await getKingdomView(t.db);
  let guard = 0;
  while (!view.combat.outcome && guard < 40) {
    const s = view.combat;
    let act: 'attack' | 'defend' | 'skill' = 'attack';
    if (s.enemyIntent === 'heavy') act = 'defend';
    else if (skillAffordable(s)) act = 'skill';
    await performCombatAction(t.db, act, s.turnNumber, s.updatedAt);
    view = await getKingdomView(t.db);
    guard += 1;
  }
  return view;
}

suite('V1-06A — économie actions réelles', () => {
  let t: TestDb;
  beforeEach(async () => {
    t = await openNodeSqliteDb();
  });
  afterEach(() => t.close());

  test('campagne : victoire sans nouvel or', async () => {
    const before = await rpgRepo.getGoldBalance(t.db);
    await winCampaignStage(t, 'eloria_forest_01');
    const after = await rpgRepo.getGoldBalance(t.db);
    expect(after).toBe(before);
    const key = campaignFirstWinKey('eloria_forest_01');
    const row = await t.db.getFirstAsync(`SELECT id FROM wallet_ledger WHERE idempotency_key = ?`, key);
    expect(row).toBeFalsy();
  });

  test('arène : victoire sans ressource (or)', async () => {
    const before = await rpgRepo.getGoldBalance(t.db);
    await winArena(t);
    const after = await rpgRepo.getGoldBalance(t.db);
    expect(after).toBe(before);
  });

  test('or historique conservé après mise à jour simulée', async () => {
    await rpgRepo.addGold(t.db, 12, 'legacy quest', 'legacy:keep', new Date().toISOString());
    await getRenewableQuestBoard(t.db);
    expect(await rpgRepo.getGoldBalance(t.db)).toBe(12);
  });

  test('quêtes combat / forge non proposées ni réclamables', async () => {
    const board = await getRenewableQuestBoard(t.db);
    const internal = board.entries.filter((e) => isInternalEconomyProof(e.template.proof));
    expect(internal.some((e) => e.state === 'offered')).toBe(false);

    const tmpl = RENEWABLE_TEMPLATES.find((x) => x.id === 'rnw_beat_thorn')!;
    const inst = createId('rnw');
    await renewableQuestRepo.insertOffered(t.db, inst, tmpl.id, tmpl.category, tmpl.rewardGold, new Date().toISOString());
    await getRenewableQuestBoard(t.db);
    const accept = await acceptRenewableQuest(t.db, inst);
    expect(accept.ok).toBe(false);

    const inst2 = createId('rnw');
    await renewableQuestRepo.insertOffered(t.db, inst2, tmpl.id, tmpl.category, tmpl.rewardGold, new Date().toISOString());
    await t.db.runAsync(
      `UPDATE renewable_quest_instances SET status = 'ready', accepted_at = ?, progress_json = '{}' WHERE id = ?`,
      new Date().toISOString(),
      inst2,
    );
    const claim = await claimRenewableQuest(t.db, inst2);
    expect(claim.ok).toBe(false);
  });

  test('mission du jour réelle encore réclamable', async () => {
    const tz = 'Europe/Paris';
    const date = '2026-03-11';
    const T_ACCEPT = '2026-03-11T08:00:00.000Z';
    const T_CLAIM = '2026-03-11T09:00:00.000Z';
    await t.db.runAsync(
      `INSERT OR IGNORE INTO daily_quest_sets (local_date, replacements_used, created_at, updated_at) VALUES (?, 0, ?, ?)`,
      date,
      T_ACCEPT,
      T_ACCEPT,
    );
    const offerId = `off-${date}-dq_proches_call`;
    await t.db.runAsync(
      `INSERT INTO daily_quest_offers (id, local_date, slot_index, template_id, params_json, state, created_at, updated_at)
       VALUES (?, ?, 0, 'dq_proches_call', '{}', 'offered', ?, ?)`,
      offerId,
      date,
      T_ACCEPT,
      T_ACCEPT,
    );
    const opts = (iso: string) => ({ timeZone: tz, dayStartHour: 4, now: new Date(iso) });
    const accept = await acceptDailyQuest(t.db, offerId, opts(T_ACCEPT));
    expect(accept.ok).toBe(true);
    if (!accept.ok) throw new Error('accept');
    const inst = accept.instanceId;
    const c = await addContact(t.db, { name: 'Test' }, opts('2026-03-11T08:05:00.000Z'));
    expect(c.ok).toBe(true);
    if (!c.ok) throw new Error('contact');
    expect(
      (await addCall(t.db, { contactId: c.contact.id, calledAt: new Date('2026-03-11T08:40:00.000Z') }, opts('2026-03-11T08:41:00.000Z'))).ok,
    ).toBe(true);
    const claim = await claimRenewableQuest(t.db, inst, new Date(T_CLAIM));
    expect(claim.ok).toBe(true);
    expect((claim.gold ?? 0)).toBeGreaterThan(0);
    const card = (await getDailyQuestBlock(t.db, opts(T_CLAIM))).cards.find(
      (c) => c.template.id === 'dq_proches_call',
    );
    expect(card?.state).toBe('claimed');
  });

  test('catalogue jouable sans preuves RPG internes', () => {
    expect(PLAYABLE_RENEWABLE_TEMPLATES.every((x) => !isInternalEconomyProof(x.proof))).toBe(true);
    expect(PLAYABLE_RENEWABLE_TEMPLATES.some((x) => x.id === 'rnw_beat_thorn')).toBe(false);
  });

  test('progression 10 paliers inchangée', async () => {
    await winCampaignStage(t, 'eloria_forest_01');
    const view = await getKingdomView(t.db);
    expect(view.campaign.highestUnlocked).toBe(2);
    expect(view.campaign.stages[0]?.status).toBe('cleared');
  });

  test('backup/restore après victoire campagne', async () => {
    await winCampaignStage(t, 'eloria_forest_01');
    const { manifest, data } = await exportBackupPayload(t.db);
    const db2 = await openNodeSqliteDb();
    try {
      await importBackupPayload(db2.db, manifest, data);
      const view = await getKingdomView(db2.db);
      expect(view.campaign.stages[0]?.status).toBe('cleared');
      expect(await rpgRepo.getGoldBalance(db2.db)).toBe(await rpgRepo.getGoldBalance(t.db));
    } finally {
      db2.close();
    }
  });
});