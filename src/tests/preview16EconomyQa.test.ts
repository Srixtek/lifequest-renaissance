import { __setPolicyActivatedAtForTests } from '../domain/services/realActionPolicyActivation';
import { compensateAndReleaseEvidence } from '../domain/services/economyCompensationService';
import * as rpgRepo from '../data/db/repositories/rpgRepo';
import { creditRealActionBase, creditQuestBonus } from '../domain/services/realActionRewardService';
import {
  acceptWeeklyQuest,
  claimWeeklyQuest,
} from '../domain/services/weeklyQuestService';
import { cancelSession, addSession } from '../domain/services/sportTrackerService';
import { validateSessionForm } from '../domain/rules/sport';
import {
  SHARED_DAILY_GOLD_CAP,
  SHARED_DAILY_GOLD_MIN_BEYOND_SOFT,
  SHARED_DAILY_GOLD_SOFT_CAP,
} from '../domain/services/goldDailyCap';
import { QUEST_BONUS_MULTIPLIER } from '../domain/services/realActionRewardPolicy';
import { nodeSqliteAvailable, openNodeSqliteDb, type TestDb } from './helpers/nodeSqliteDb';

const suite = nodeSqliteAvailable() ? describe : describe.skip;
const TZ = 'Europe/Paris';
const at = (iso: string) => new Date(iso);
const o = (iso: string) => ({ timeZone: TZ, dayStartHour: 4, now: at(iso) });
const POLICY_AT = '2026-03-01T00:00:00.000Z';
const WEEK = '2026-03-09';
const T_ACCEPT = '2026-03-11T08:00:00.000Z';

suite('Preview.16 — économie hebdo / plafond', () => {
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

  const legacyWeekPaid12 = async () => {
    await forceWeek();
    const inst = await acceptWalks();
    const w1 = await walk(T_ACCEPT, '12');
    const w2 = await walk('2026-03-12T09:00:00.000Z', '12');
    const w3 = await walk('2026-03-13T09:00:00.000Z', '12');
    if (!w1.ok || !w2.ok || !w3.ok) throw new Error('walk');
    const e1 = await baseForWalk(w1.session.id, 4, T_ACCEPT);
    const e2 = await baseForWalk(w2.session.id, 4, '2026-03-12T09:00:00.000Z');
    const e3 = await baseForWalk(w3.session.id, 4, '2026-03-13T09:00:00.000Z');
    await claimWeeklyQuest(t.db, inst, o('2026-03-14T09:00:00.000Z'));
    await t.db.runAsync(
      `UPDATE quest_evidence_allocations SET weekly_bonus_share = NULL WHERE instance_id = ?`,
      inst,
    );
    return { inst, keys: [e1, e2, e3] as const };
  };

  test('legacy hebdo 12 or — annulations dans 3 ordres, plafond cumulé = bonus initial', async () => {
    const orders = [
      [0, 1, 2],
      [2, 0, 1],
      [1, 2, 0],
    ] as const;
    for (const order of orders) {
      const { inst, keys } = await legacyWeekPaid12();
      const paid = Number(
        (await t.db.getFirstAsync<{ amount: number }>(
          `SELECT amount FROM wallet_ledger WHERE idempotency_key = ?`,
          `real-action:bonus:weekly:${inst}`,
        ))?.amount ?? 0,
      );
      expect(paid).toBe(12);
      const before = await rpgRepo.getGoldBalance(t.db);
      for (const i of order) {
        await t.db.withExclusiveTransactionAsync(async (tx) => {
          await compensateAndReleaseEvidence(tx, keys[i]!, 'Annulation', at('2026-03-14T10:00:00.000Z'));
        });
      }
      const traceSum = Number(
        (await t.db.getFirstAsync<{ s: number }>(
          `SELECT COALESCE(SUM(gross_gold),0) AS s FROM economy_compensation_traces WHERE instance_id = ?`,
          inst,
        ))?.s ?? 0,
      );
      expect(traceSum).toBe(12);
      expect(traceSum).toBeLessThanOrEqual(paid);
      t.close();
      t = await openNodeSqliteDb();
    }
  });

  test('parts figées 3×4 — somme = 12', async () => {
    await forceWeek();
    const inst = await acceptWalks();
    const w1 = await walk(T_ACCEPT, '12');
    const w2 = await walk('2026-03-12T09:00:00.000Z', '12');
    const w3 = await walk('2026-03-13T09:00:00.000Z', '12');
    if (!w1.ok || !w2.ok || !w3.ok) throw new Error('walk');
    await baseForWalk(w1.session.id, 4, T_ACCEPT);
    await baseForWalk(w2.session.id, 4, '2026-03-12T09:00:00.000Z');
    await baseForWalk(w3.session.id, 4, '2026-03-13T09:00:00.000Z');
    await claimWeeklyQuest(t.db, inst, o('2026-03-14T09:00:00.000Z'));
    const shares = await t.db.getAllAsync<{ weekly_bonus_share: number }>(
      `SELECT weekly_bonus_share FROM quest_evidence_allocations WHERE instance_id = ? ORDER BY evidence_key`,
      inst,
    );
    expect(shares.map((s) => s.weekly_bonus_share)).toEqual([4, 4, 4]);
    expect(shares.reduce((s, r) => s + Number(r.weekly_bonus_share), 0)).toBe(12);
  });

  test('quête jour ×2 — bonus sur base réellement payée (plafond doux)', async () => {
    const day = '2026-03-15T10:00:00.000Z';
    const ev = 'divers:preview16-soft';
    await t.db.runAsync(
      `INSERT INTO real_action_base_rewards
         (id, evidence_key, evidence_group, source, action_kind, base_gold, ledger_key, occurred_at, created_at, policy_version)
       VALUES ('rab16', ?, ?, 'divers', 'divers_activity', 1, ?, ?, ?, 2)`,
      ev,
      ev,
      `real-action:base:${ev}`,
      day,
      day,
    );
    await t.db.runAsync(`DELETE FROM wallet_ledger`);
    await rpgRepo.addGold(t.db, 1, 'base réduite', `real-action:base:${ev}`, day);
    const base = Number(
      (await t.db.getFirstAsync<{ base_gold: number }>(`SELECT base_gold FROM real_action_base_rewards WHERE evidence_key = ?`, ev))
        ?.base_gold ?? 0,
    );
    expect(base).toBe(1);
    const before = await rpgRepo.getGoldBalance(t.db);
    const bonus = await creditQuestBonus(t.db, {
      instanceId: 'dly_preview16',
      evidenceKey: ev,
      questTitle: 'Test',
      now: at(day),
    });
    expect(bonus).toBe(Math.floor(base * QUEST_BONUS_MULTIPLIER));
    expect(bonus).toBe(1);
    expect(await rpgRepo.getGoldBalance(t.db) - before).toBe(bonus);
    const earned = Number(
      (
        await t.db.getFirstAsync<{ s: number }>(
          `SELECT COALESCE(SUM(amount),0) AS s FROM wallet_ledger WHERE resource = 'gold'`,
        )
      )?.s ?? 0,
    );
    expect(earned).toBeLessThanOrEqual(SHARED_DAILY_GOLD_CAP + 4);
  });
});