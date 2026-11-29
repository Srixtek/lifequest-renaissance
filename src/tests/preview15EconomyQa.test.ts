import { __setPolicyActivatedAtForTests } from '../domain/services/realActionPolicyActivation';
import { compensateAndReleaseEvidence } from '../domain/services/economyCompensationService';
import * as rpgRepo from '../data/db/repositories/rpgRepo';
import { creditRealActionBase } from '../domain/services/realActionRewardService';
import {
  acceptWeeklyQuest,
  claimWeeklyQuest,
} from '../domain/services/weeklyQuestService';
import { cancelSession, addSession } from '../domain/services/sportTrackerService';
import { validateSessionForm } from '../domain/rules/sport';
import { exportBackupPayload, importBackupPayload } from '../domain/services/backupService';
import { computeSharedGoldGrant, SHARED_DAILY_GOLD_CAP } from '../domain/services/goldDailyCap';
import { QUEST_BONUS_MULTIPLIER } from '../domain/services/realActionRewardPolicy';
import { nodeSqliteAvailable, openNodeSqliteDb, type TestDb } from './helpers/nodeSqliteDb';

const suite = nodeSqliteAvailable() ? describe : describe.skip;
const TZ = 'Europe/Paris';
const at = (iso: string) => new Date(iso);
const o = (iso: string) => ({ timeZone: TZ, dayStartHour: 4, now: at(iso) });
const POLICY_AT = '2026-03-01T00:00:00.000Z';
const WEEK = '2026-03-09';
const T_ACCEPT = '2026-03-11T08:00:00.000Z';

suite('Preview.15 — économie hebdo figée', () => {
  let t: TestDb;

  beforeEach(async () => {
    __setPolicyActivatedAtForTests(POLICY_AT);
    t = await openNodeSqliteDb();
  });
  afterEach(() => {
    t.close();
    __setPolicyActivatedAtForTests('2099-01-01T00:00:00.000Z');
  });

  const forceWeek = async () => {
    const iso = `${WEEK}T00:00:00.000Z`;
    await t.db.runAsync(
      `INSERT OR IGNORE INTO weekly_quest_sets (week_start, replacements_used, created_at, updated_at) VALUES (?, 0, ?, ?)`,
      WEEK,
      iso,
      iso,
    );
    await t.db.runAsync(
      `INSERT INTO weekly_quest_offers (id, week_start, slot_index, template_id, state, created_at, updated_at)
       VALUES ('wo-walk', ?, 0, 'wq_walks', 'offered', ?, ?)`,
      WEEK,
      iso,
      iso,
    );
  };

  const walk = async (iso: string, min: string) => {
    const form = validateSessionForm({
      activityId: 'walking',
      reps: '',
      durationMin: min,
      distanceKm: '',
      freeMetric: 'duration',
      disciplineName: '',
      note: '',
    });
    if (!form.ok) throw new Error('form');
    return addSession(t.db, { session: form.value, performedAt: at(iso) }, o(iso));
  };

  const acceptWalks = async () => {
    const r = await acceptWeeklyQuest(t.db, 'wo-walk', o(T_ACCEPT));
    if (!r.ok) throw new Error(r.message);
    return r.instanceId;
  };

  const baseForWalk = async (sessionId: string, baseGold: number, iso: string) => {
    const ev = `sport_session:${sessionId}`;
    await creditRealActionBase(
      t.db,
      {
        evidenceKey: ev,
        evidenceGroup: `sport:${sessionId}`,
        source: 'sport',
        actionKind: 'sport_achieved',
        occurredAt: iso,
      },
      at(iso),
    );
    if (baseGold > 0) {
      await t.db.runAsync(`UPDATE real_action_base_rewards SET base_gold = ? WHERE evidence_key = ?`, baseGold, ev);
    }
    return ev;
  };

  test('trois preuves égales : parts figées, annulations successives stables', async () => {
    await forceWeek();
    const inst = await acceptWalks();
    const w1 = await walk(T_ACCEPT, '12');
    const w2 = await walk('2026-03-12T09:00:00.000Z', '12');
    const w3 = await walk('2026-03-13T09:00:00.000Z', '12');
    if (!w1.ok || !w2.ok || !w3.ok) throw new Error('walk');
    const e1 = await baseForWalk(w1.session.id, 4, T_ACCEPT);
    const e2 = await baseForWalk(w2.session.id, 4, '2026-03-12T09:00:00.000Z');
    const e3 = await baseForWalk(w3.session.id, 4, '2026-03-13T09:00:00.000Z');
    const claim = await claimWeeklyQuest(t.db, inst, o('2026-03-14T09:00:00.000Z'));
    expect(claim.ok).toBe(true);
    const shares = await t.db.getAllAsync<{ evidence_key: string; weekly_bonus_share: number }>(
      `SELECT evidence_key, weekly_bonus_share FROM quest_evidence_allocations WHERE instance_id = ? ORDER BY evidence_key`,
      inst,
    );
    expect(shares.map((s) => s.weekly_bonus_share)).toEqual([4, 4, 4]);
    const paid = Number(
      (await t.db.getFirstAsync<{ amount: number }>(
        `SELECT amount FROM wallet_ledger WHERE idempotency_key = ?`,
        `real-action:bonus:weekly:${inst}`,
      ))?.amount ?? 0,
    );
    for (const ev of [e1, e2, e3]) {
      await t.db.withExclusiveTransactionAsync(async (tx) => {
        await compensateAndReleaseEvidence(tx, ev, 'Test', at('2026-03-14T10:00:00.000Z'));
      });
    }
    const traceSum = Number(
      (await t.db.getFirstAsync<{ s: number }>(
        `SELECT COALESCE(SUM(gross_gold),0) AS s FROM economy_compensation_traces WHERE instance_id = ?`,
        inst,
      ))?.s ?? 0,
    );
    expect(traceSum).toBeLessThanOrEqual(paid);
    expect(traceSum).toBe(12);
    const perTrace = await t.db.getAllAsync<{ gross_gold: number }>(
      `SELECT gross_gold FROM economy_compensation_traces WHERE instance_id = ? ORDER BY created_at`,
      inst,
    );
    expect(perTrace.map((r) => r.gross_gold)).toEqual([4, 4, 4]);
  });

  test('valeurs de base différentes : parts proportionnelles au paiement', async () => {
    await forceWeek();
    const inst = await acceptWalks();
    const w1 = await walk(T_ACCEPT, '12');
    const w2 = await walk('2026-03-12T09:00:00.000Z', '12');
    const w3 = await walk('2026-03-13T09:00:00.000Z', '12');
    if (!w1.ok || !w2.ok || !w3.ok) throw new Error('walk');
    await baseForWalk(w1.session.id, 6, T_ACCEPT);
    await baseForWalk(w2.session.id, 3, '2026-03-12T09:00:00.000Z');
    await baseForWalk(w3.session.id, 1, '2026-03-13T09:00:00.000Z');
    await claimWeeklyQuest(t.db, inst, o('2026-03-14T09:00:00.000Z'));
    const rows = await t.db.getAllAsync<{ weekly_bonus_share: number }>(
      `SELECT a.weekly_bonus_share FROM quest_evidence_allocations a ORDER BY a.evidence_key`,
    );
    const sum = rows.reduce((s, r) => s + Number(r.weekly_bonus_share), 0);
    expect(sum).toBe(10);
    expect(rows[0]!.weekly_bonus_share).toBeGreaterThan(rows[2]!.weekly_bonus_share);
  });

  test('or dépensé : compensation partielle + dette, replay idempotent', async () => {
    await forceWeek();
    const inst = await acceptWalks();
    const w1 = await walk(T_ACCEPT, '12');
    const w2 = await walk('2026-03-12T09:00:00.000Z', '12');
    const w3 = await walk('2026-03-13T09:00:00.000Z', '12');
    if (!w1.ok || !w2.ok || !w3.ok) throw new Error('walk');
    const ev = await baseForWalk(w1.session.id, 4, T_ACCEPT);
    await baseForWalk(w2.session.id, 4, '2026-03-12T09:00:00.000Z');
    await baseForWalk(w3.session.id, 4, '2026-03-13T09:00:00.000Z');
    await claimWeeklyQuest(t.db, inst, o('2026-03-14T09:00:00.000Z'));
    const bal = await rpgRepo.getGoldBalance(t.db);
    await t.db.withExclusiveTransactionAsync(async (tx) => {
      await rpgRepo.spendGold(tx, bal, 'dépense', 'wallet:all', T_ACCEPT);
    });
    expect(await rpgRepo.getGoldBalance(t.db)).toBe(0);
    const share = Number(
      (await t.db.getFirstAsync<{ weekly_bonus_share: number }>(
        `SELECT weekly_bonus_share FROM quest_evidence_allocations WHERE evidence_key = ?`,
        ev,
      ))?.weekly_bonus_share ?? 0,
    );
    await t.db.withExclusiveTransactionAsync(async (tx) => {
      await compensateAndReleaseEvidence(tx, ev, 'Annulation', at('2026-03-14T10:00:00.000Z'));
    });
    const debt = await t.db.getFirstAsync<{ amount_owed: number }>(
      `SELECT amount_owed FROM gold_compensation_debt WHERE reference_key LIKE ?`,
      `%${ev}`,
    );
    expect(Number(debt?.amount_owed ?? 0)).toBe(share);
    expect(
      Number(
        (await t.db.getFirstAsync<{ wallet_reversed: number }>(
          `SELECT wallet_reversed FROM economy_compensation_traces WHERE evidence_key = ?`,
          ev,
        ))?.wallet_reversed ?? 0,
      ),
    ).toBe(0);
    const traces = await t.db.getFirstAsync<{ c: number }>(
      `SELECT COUNT(*) AS c FROM economy_compensation_traces WHERE evidence_key = ?`,
      ev,
    );
    expect(traces?.c).toBe(1);
    const before = await rpgRepo.getGoldBalance(t.db);
    await t.db.withExclusiveTransactionAsync(async (tx) => {
      await compensateAndReleaseEvidence(tx, ev, 'Replay', at('2026-03-14T11:00:00.000Z'));
    });
    expect(await rpgRepo.getGoldBalance(t.db)).toBe(before);
  });

  test('backup restaure parts figées et traces de compensation', async () => {
    await forceWeek();
    const inst = await acceptWalks();
    const w1 = await walk(T_ACCEPT, '12');
    const w2 = await walk('2026-03-12T09:00:00.000Z', '12');
    const w3 = await walk('2026-03-13T09:00:00.000Z', '12');
    if (!w1.ok || !w2.ok || !w3.ok) throw new Error('walk');
    const ev = await baseForWalk(w1.session.id, 4, T_ACCEPT);
    await baseForWalk(w2.session.id, 4, '2026-03-12T09:00:00.000Z');
    await baseForWalk(w3.session.id, 4, '2026-03-13T09:00:00.000Z');
    await claimWeeklyQuest(t.db, inst, o('2026-03-14T09:00:00.000Z'));
    await t.db.withExclusiveTransactionAsync(async (tx) => {
      await compensateAndReleaseEvidence(tx, ev, 'Annulation', at('2026-03-14T10:00:00.000Z'));
    });
    const { manifest, data } = await exportBackupPayload(t.db, '0.2.0-preview.15-qa');
    const t2 = await openNodeSqliteDb();
    await importBackupPayload(t2.db, manifest as { format: string }, data);
    const share = await t2.db.getFirstAsync<{ weekly_bonus_share: number }>(
      `SELECT weekly_bonus_share FROM quest_evidence_allocations WHERE evidence_key = ?`,
      ev,
    );
    expect(share?.weekly_bonus_share).not.toBeNull();
    const trace = await t2.db.getFirstAsync<{ gross_gold: number }>(
      `SELECT gross_gold FROM economy_compensation_traces WHERE evidence_key = ?`,
      ev,
    );
    expect(Number(trace?.gross_gold)).toBeGreaterThan(0);
    t2.close();
  });

  test('bonus ×2 : une seule courbe sans double diminution', () => {
    const earned = SHARED_DAILY_GOLD_CAP - 1;
    const basePaid = 4;
    const bonusNominal = Math.floor(basePaid * QUEST_BONUS_MULTIPLIER);
    const single = computeSharedGoldGrant(basePaid + bonusNominal, earned - basePaid);
    const split = computeSharedGoldGrant(bonusNominal, earned);
    expect(single - basePaid).toBeGreaterThanOrEqual(split);
  });

  test('migration 028 appliquée', async () => {
    const m = await t.db.getFirstAsync<{ version: number }>(`SELECT MAX(version) AS version FROM schema_migrations`);
    expect(Number(m?.version ?? 0)).toBeGreaterThanOrEqual(28);
    const col = await t.db.getFirstAsync<{ c: number }>(`SELECT COUNT(*) AS c FROM pragma_table_info('quest_evidence_allocations') WHERE name = 'weekly_bonus_share'`);
    expect(Number(col?.c)).toBe(1);
  });

  test('annulation marche via cancelSession libère preuve non allouée', async () => {
    const w = await walk(T_ACCEPT, '12');
    if (!w.ok) throw new Error('walk');
    await baseForWalk(w.session.id, 4, T_ACCEPT);
    const ev = `sport_session:${w.session.id}`;
    await cancelSession(t.db, w.session.id, o('2026-03-11T12:00:00.000Z'));
    await t.db.withExclusiveTransactionAsync(async (tx) => {
      const r = await compensateAndReleaseEvidence(tx, ev, 'Annulation', at('2026-03-11T13:00:00.000Z'));
      expect(r.reversedGold).toBeGreaterThanOrEqual(0);
    });
  });
});