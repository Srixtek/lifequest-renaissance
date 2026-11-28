import {
  isInternalEconomyProof,
  RENEWABLE_TEMPLATES,
} from '../data/content/renewableQuestTemplates';
import { resolveDailyOpenRoute } from '../domain/services/dailyQuestNavigation';
import { acceptDailyQuest, getDailyQuestBlock } from '../domain/services/dailyQuestService';
import { confirmGoalDay } from '../domain/services/trackingService';
import { filterOtherRenewableEntries } from '../domain/services/otherRenewableQuestFilter';
import * as renewableQuestRepo from '../data/db/repositories/renewableQuestRepo';
import * as rpgRepo from '../data/db/repositories/rpgRepo';
import { createId } from '../utils/id';
import {
  acceptRenewableQuest,
  claimRenewableQuest,
  getRenewableQuestBoard,
  startRenewableTimer,
  succeedRenewableTimer,
} from '../domain/services/renewableQuestService';
import { acceptQuest, claimQuest, getQuestBoard } from '../domain/services/questService';
import { buildWhatToDoNow } from '../domain/services/whatToDoNowService';
import { exportBackupPayload, importBackupPayload } from '../domain/services/backupService';
import { nodeSqliteAvailable, openNodeSqliteDb, type TestDb } from './helpers/nodeSqliteDb';
import * as goalRepo from '../data/db/repositories/goalRepo';

const HAS_SQLITE = nodeSqliteAvailable();
const suite = HAS_SQLITE ? describe : describe.skip;

suite('V1-06A-R — accès quêtes réelles', () => {
  let t: TestDb;
  beforeEach(async () => {
    t = await openNodeSqliteDb();
  });
  afterEach(() => t.close());

  test('1. quête renouvelable réelle visible et acceptation depuis le carnet', async () => {
    const board = await getRenewableQuestBoard(t.db);
    const visible = filterOtherRenewableEntries(board.entries);
    const offer = visible.find((e) => e.state === 'offered' && e.template.proof === 'breathing_timer');
    expect(offer).toBeTruthy();
    if (!offer) throw new Error('no offer');
    const accept = await acceptRenewableQuest(t.db, offer.instanceId);
    expect(accept.ok).toBe(true);
    const after = filterOtherRenewableEntries((await getRenewableQuestBoard(t.db)).entries);
    expect(after.some((e) => e.instanceId === offer.instanceId && e.state === 'active')).toBe(true);
  });

  test('2. réclamation unique quand prête', async () => {
    const inst = createId('rnw');
    const tmpl = RENEWABLE_TEMPLATES.find((x) => x.id === 'rnw_breathe_3')!;
    const past = new Date(Date.now() - 200_000).toISOString();
    await renewableQuestRepo.insertOffered(t.db, inst, tmpl.id, tmpl.category, tmpl.rewardGold, past);
    await acceptRenewableQuest(t.db, inst);
    await startRenewableTimer(t.db, inst);
    await t.db.runAsync(
      `UPDATE renewable_quest_instances SET progress_json = ? WHERE id = ?`,
      JSON.stringify({
        timer: { kind: 'breathing', startedUtc: past, targetSec: 180, state: 'running' },
      }),
      inst,
    );
    expect((await succeedRenewableTimer(t.db, inst)).ok).toBe(true);
    const claim1 = await claimRenewableQuest(t.db, inst);
    expect(claim1.ok).toBe(true);
    const claim2 = await claimRenewableQuest(t.db, inst);
    expect(claim2.ok).toBe(false);
    const ledger = await t.db.getFirstAsync<{ n: number }>(
      `SELECT COUNT(*) AS n FROM wallet_ledger WHERE idempotency_key = ?`,
      `renewable:${inst}:reward`,
    );
    expect(ledger?.n).toBe(1);
  });

  test('3. respiration : route ouvrable vers onglet Quêtes avec instanceId', async () => {
    const tz = 'Europe/Paris';
    const date = '2026-04-01';
    const T_ACCEPT = '2026-04-01T08:00:00.000Z';
    await t.db.runAsync(
      `INSERT OR IGNORE INTO daily_quest_sets (local_date, replacements_used, created_at, updated_at) VALUES (?, 0, ?, ?)`,
      date,
      T_ACCEPT,
      T_ACCEPT,
    );
    const offerId = `off-${date}-rnw_breathe_calm`;
    await t.db.runAsync(
      `INSERT INTO daily_quest_offers (id, local_date, slot_index, template_id, params_json, state, created_at, updated_at)
       VALUES (?, ?, 0, 'rnw_breathe_calm', '{}', 'offered', ?, ?)`,
      offerId,
      date,
      T_ACCEPT,
      T_ACCEPT,
    );
    const accept = await acceptDailyQuest(t.db, offerId, { timeZone: tz, dayStartHour: 4, now: new Date(T_ACCEPT) });
    expect(accept.ok).toBe(true);
    if (!accept.ok) throw new Error('accept');
    const card = (await getDailyQuestBlock(t.db, { timeZone: tz, dayStartHour: 4, now: new Date(T_ACCEPT) })).cards.find(
      (c) => c.template.id === 'rnw_breathe_calm',
    );
    expect(card?.state).toBe('active');
    const route = resolveDailyOpenRoute(card!);
    expect(route).toEqual({ kind: 'goals', instanceId: accept.instanceId });
    const filtered = filterOtherRenewableEntries((await getRenewableQuestBoard(t.db)).entries);
    expect(filtered.some((e) => e.instanceId === accept.instanceId)).toBe(true);
  });

  test('4. accueil CTA pointe une mission réelle identifiable', async () => {
    const board = await getRenewableQuestBoard(t.db);
    const offer = filterOtherRenewableEntries(board.entries).find((e) => e.state === 'offered');
    expect(offer).toBeTruthy();
    if (!offer) throw new Error('offer');
    await acceptRenewableQuest(t.db, offer.instanceId);
    await startRenewableTimer(t.db, offer.instanceId);
    const w = await buildWhatToDoNow(t.db, {
      activeGoals: [],
      todayTracking: {},
      vapeDelayMin: null,
      vapeRunning: false,
    });
    expect(w.route.kind).toBe('goals');
    if (w.route.kind === 'goals') {
      expect(w.route.instanceId).toBeTruthy();
    }
    expect(w.kind).toBe('chrono');
  });

  test('5. quête acceptée héritée encore accessible', async () => {
    const inst = createId('rnw');
    const tmpl = RENEWABLE_TEMPLATES.find((x) => x.id === 'rnw_declare_habit')!;
    await renewableQuestRepo.insertOffered(t.db, inst, tmpl.id, tmpl.category, tmpl.rewardGold, new Date().toISOString());
    await acceptRenewableQuest(t.db, inst);
    const filtered = filterOtherRenewableEntries((await getRenewableQuestBoard(t.db)).entries);
    expect(filtered.some((e) => e.instanceId === inst && e.state === 'active')).toBe(true);
  });

  test('6. pas de réactivation combat / forge', async () => {
    const board = await getRenewableQuestBoard(t.db);
    const visible = filterOtherRenewableEntries(board.entries);
    expect(visible.every((e) => !isInternalEconomyProof(e.template.proof))).toBe(true);
    const combat = RENEWABLE_TEMPLATES.find((x) => x.id === 'rnw_beat_thorn')!;
    const inst = createId('rnw');
    await renewableQuestRepo.insertOffered(t.db, inst, combat.id, combat.category, combat.rewardGold, new Date().toISOString());
    await getRenewableQuestBoard(t.db);
    expect((await acceptRenewableQuest(t.db, inst)).ok).toBe(false);
  });

  test('7. écart seul ne crée pas une nouvelle offre déclaration habitude', async () => {
    await getRenewableQuestBoard(t.db);
    const board = await getRenewableQuestBoard(t.db);
    const habitOffers = board.entries.filter(
      (e) => e.state === 'offered' && e.template.proof === 'habit_declaration',
    );
    expect(habitOffers.length).toBe(0);
    await goalRepo.insertGoal(
      t.db,
      {
        id: 'g_miss',
        title: 'Test habitude',
        kind: 'habit',
        unit: null,
        weight: 1,
        status: 'active',
        templateId: null,
        sensitive: false,
        followWithoutXp: false,
        createdAt: '2026-04-01T00:00:00.000Z',
      },
      {
        id: 'gv_miss',
        goalId: 'g_miss',
        version: 1,
        tier: 'normal',
        targetValue: null,
        scheduleKind: 'daily',
        weeklyTargetCount: null,
        notes: null,
        effectiveFrom: '2026-04-01',
        effectiveTo: null,
      },
    );
    await confirmGoalDay(t.db, 'g_miss', '2026-04-02', 'miss', null);
    const board2 = await getRenewableQuestBoard(t.db);
    const ready = board2.entries.filter((e) => e.template.proof === 'habit_declaration' && e.state === 'ready');
    expect(ready.length).toBe(0);
  });

  test('8. missions jour et semaine inchangées', async () => {
    const tz = 'Europe/Paris';
    const date = '2026-04-03';
    const T = '2026-04-03T09:00:00.000Z';
    await t.db.runAsync(
      `INSERT OR IGNORE INTO daily_quest_sets (local_date, replacements_used, created_at, updated_at) VALUES (?, 0, ?, ?)`,
      date,
      T,
      T,
    );
    const offerId = `off-${date}-dq_divers_activity`;
    await t.db.runAsync(
      `INSERT INTO daily_quest_offers (id, local_date, slot_index, template_id, params_json, state, created_at, updated_at)
       VALUES (?, ?, 1, 'dq_divers_activity', '{}', 'offered', ?, ?)`,
      offerId,
      date,
      T,
      T,
    );
    const accept = await acceptDailyQuest(t.db, offerId, { timeZone: tz, dayStartHour: 4, now: new Date(T) });
    expect(accept.ok).toBe(true);
    const generic = filterOtherRenewableEntries((await getRenewableQuestBoard(t.db)).entries);
    expect(generic.some((e) => e.template.id === 'dq_divers_activity')).toBe(false);
  });

  test('9. pas de double paiement ni perte de sauvegarde', async () => {
    await acceptQuest(t.db, 'breathe_once');
    const before = await rpgRepo.getGoldBalance(t.db);
    const exported = await exportBackupPayload(t.db);
    const db2 = await openNodeSqliteDb();
    try {
      await importBackupPayload(db2.db, exported.manifest, exported.data);
      const row = await db2.db.getFirstAsync<{ status: string }>(
        `SELECT status FROM quest_instances WHERE quest_id = 'breathe_once'`,
      );
      expect(row?.status).toBe('accepted');
      const claim = await claimQuest(db2.db, 'breathe_once');
      expect(claim.ok).toBe(false);
      expect(await rpgRepo.getGoldBalance(db2.db)).toBe(before);
    } finally {
      db2.close();
    }
    const board = await getQuestBoard(t.db);
    expect(board.entries.some((e) => e.def.id === 'breathe_once')).toBe(true);
  });
});