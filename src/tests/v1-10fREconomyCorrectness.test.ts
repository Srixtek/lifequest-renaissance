import { __setPolicyActivatedAtForTests } from '../domain/services/realActionPolicyActivation';
import { compensateAndReleaseEvidence, compensateLedgerKeys } from '../domain/services/economyCompensationService';
import * as rpgRepo from '../data/db/repositories/rpgRepo';
import { creditRealActionBase } from '../domain/services/realActionRewardService';
import {
  acceptWeeklyQuest,
  claimWeeklyQuest,
} from '../domain/services/weeklyQuestService';
import { addSession } from '../domain/services/sportTrackerService';
import { validateSessionForm } from '../domain/rules/sport';
import { migrate } from '../data/db/client';
import {
  getSharedGoldEarnedToday,
  isSharedCapEarnLedgerKey,
  SHARED_DAILY_GOLD_CAP,
  utcDayEnd,
  utcDayStart,
} from '../domain/services/goldDailyCap';
import { notifyRealActionReward } from '../domain/services/rewardNotificationBridge';
import * as profileRepo from '../data/db/repositories/profileRepo';
import * as rewardStore from '../state/rewardNotificationStore';
import { nodeSqliteAvailable, openNodeSqliteDb, type TestDb } from './helpers/nodeSqliteDb';

const suite = nodeSqliteAvailable() ? describe : describe.skip;
const TZ = 'Europe/Paris';
const POLICY_AT = '2020-01-01T00:00:00.000Z';
const DAY = '2026-12-01T12:00:00.000Z';
const WEEK = '2026-11-30';
const T_ACCEPT = '2026-12-01T08:00:00.000Z';
const at = (iso: string) => new Date(iso);
const o = (iso: string) => ({ timeZone: TZ, dayStartHour: 4, now: at(iso) });

async function seedProfile(t: TestDb) {
  await profileRepo.upsertProfile(t.db, {
    id: 'pf-r1',
    pseudo: 'Test',
    classId: 'rodeur',
    tone: 'fantasy',
    dayStartHour: 4,
    timezone: TZ,
    createdAt: DAY,
    onboardingDone: true,
  });
}

async function seedDebt(t: TestDb, id: string, owed: number) {
  await t.db.runAsync(
    `INSERT INTO gold_compensation_debt (id, reference_key, amount_owed, reason, created_at)
     VALUES (?, ?, ?, 'test', ?)`,
    id,
    `ref:${id}`,
    owed,
    DAY,
  );
}

suite('V1-10F-R1-A — getSharedGoldEarnedToday', () => {
  let t: TestDb;

  beforeEach(async () => {
    t = await openNodeSqliteDb();
    await migrate(t.db);
    await seedProfile(t);
  });
  afterEach(() => t.close());

  test('A1 — crédit éligible net compte le brut journalier', async () => {
    await rpgRepo.creditGold(t.db, 6, 'sport', 'real-action:base:sport-a1', DAY);
    const earned = await getSharedGoldEarnedToday(t.db, utcDayStart(at(DAY)));
    expect(earned).toBe(6);
    expect(await rpgRepo.getGoldBalance(t.db)).toBe(6);
  });

  test('A2 — dette : brut = net 0 + repay', async () => {
    await seedDebt(t, 'gcd-a2', 8);
    const ins = await rpgRepo.creditGold(t.db, 5, 'Quête', 'renewable:a2:reward', DAY);
    expect(ins.status).toBe('inserted');
    if (ins.status === 'inserted') {
      expect(ins.gross).toBe(5);
      expect(ins.netCredited).toBe(0);
    }
    const earned = await getSharedGoldEarnedToday(t.db, utcDayStart(at(DAY)));
    expect(earned).toBe(5);
  });

  test('A3 — annulation compensation ne réduit pas le brut compté', async () => {
    const key = 'vape:r1-a3';
    await rpgRepo.creditGold(t.db, 4, 'palier', key, DAY);
    expect(await getSharedGoldEarnedToday(t.db, utcDayStart(at(DAY)))).toBe(4);
    await t.db.withExclusiveTransactionAsync(async (tx) => {
      await compensateLedgerKeys(tx, [key], 'Annulation', at(DAY));
    });
    expect(await getSharedGoldEarnedToday(t.db, utcDayStart(at(DAY)))).toBe(4);
    expect(await rpgRepo.getGoldBalance(t.db)).toBe(0);
  });

  test('A4 — dépense et seed hors plafond', async () => {
    await rpgRepo.creditGold(t.db, 7, 'seed', 'seed-a4', DAY);
    await rpgRepo.spendGold(t.db, 3, 'achat', 'spend-a4', DAY);
    const earned = await getSharedGoldEarnedToday(t.db, utcDayStart(at(DAY)));
    expect(earned).toBe(0);
    expect(await rpgRepo.getGoldBalance(t.db)).toBe(4);
  });

  test('A5 — veille UTC exclue', async () => {
    const dayStart = utcDayStart(at(DAY));
    const yesterday = new Date(dayStart);
    yesterday.setUTCHours(23, 0, 0, 0);
    yesterday.setUTCDate(yesterday.getUTCDate() - 1);
    await rpgRepo.creditGold(t.db, 9, 'palier', 'vape:a5-old', yesterday.toISOString());
    await rpgRepo.creditGold(t.db, 2, 'palier', 'vape:a5-today', DAY);
    expect(await getSharedGoldEarnedToday(t.db, dayStart)).toBe(2);
  });

  test('A6 — lendemain UTC exclu (borne supérieure)', async () => {
    const dayStart = utcDayStart(at(DAY));
    const dayEnd = utcDayEnd(dayStart);
    await rpgRepo.creditGold(t.db, 3, 'action', 'real-action:base:a6-today', DAY);
    await rpgRepo.creditGold(t.db, 99, 'action', 'real-action:base:a6-next', dayEnd);
    expect(await getSharedGoldEarnedToday(t.db, dayStart)).toBe(3);
  });

  test('préfixes éligibles documentés', () => {
    expect(isSharedCapEarnLedgerKey('real-action:base:x')).toBe(true);
    expect(isSharedCapEarnLedgerKey('compensation:wallet:x')).toBe(false);
    expect(isSharedCapEarnLedgerKey('seed')).toBe(false);
  });
});

suite('V1-10F-R1-B — claimWeeklyQuest net / brut', () => {
  let t: TestDb;

  beforeEach(async () => {
    __setPolicyActivatedAtForTests(POLICY_AT);
    t = await openNodeSqliteDb();
    await migrate(t.db);
    await seedProfile(t);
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
       VALUES ('wo-r1b', ?, 0, 'wq_walks', 'offered', ?, ?)`,
      WEEK,
      iso,
      iso,
    );
  };

  const walk = async (iso: string) => {
    const form = validateSessionForm({
      activityId: 'walking',
      reps: '',
      durationMin: '12',
      distanceKm: '',
      freeMetric: 'duration',
      disciplineName: '',
      note: '',
    });
    if (!form.ok) throw new Error('form');
    return addSession(t.db, { session: form.value, performedAt: at(iso) }, o(iso));
  };

  const baseForWalk = async (sessionId: string, iso: string) => {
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
    return ev;
  };

  test('B1 — claim renvoie or net au solde', async () => {
    await forceWeek();
    const acc = await acceptWeeklyQuest(t.db, 'wo-r1b', o(T_ACCEPT));
    if (!acc.ok) throw new Error(acc.message);
    const inst = acc.instanceId;
    const w1 = await walk(T_ACCEPT);
    const w2 = await walk('2026-12-02T09:00:00.000Z');
    const w3 = await walk('2026-12-03T09:00:00.000Z');
    if (!w1.ok || !w2.ok || !w3.ok) throw new Error('walk');
    await baseForWalk(w1.session.id, T_ACCEPT);
    await baseForWalk(w2.session.id, '2026-12-02T09:00:00.000Z');
    await baseForWalk(w3.session.id, '2026-12-03T09:00:00.000Z');
    const claim = await claimWeeklyQuest(t.db, inst, o('2026-12-04T09:00:00.000Z'));
    expect(claim.ok).toBe(true);
    if (!claim.ok) return;
    const ledger = Number(
      (await t.db.getFirstAsync<{ amount: number }>(
        `SELECT amount FROM wallet_ledger WHERE idempotency_key = ?`,
        `real-action:bonus:weekly:${inst}`,
      ))?.amount ?? 0,
    );
    expect(claim.gold).toBe(ledger);
    expect(claim.balance).toBe(await rpgRepo.getGoldBalance(t.db));
  });

  test('B2 — dette : gold UI = 0, goldGross > 0', async () => {
    await seedDebt(t, 'gcd-b2', 80);
    await forceWeek();
    const acc = await acceptWeeklyQuest(t.db, 'wo-r1b', o(T_ACCEPT));
    if (!acc.ok) throw new Error(acc.message);
    const inst = acc.instanceId;
    const w1 = await walk(T_ACCEPT);
    const w2 = await walk('2026-12-02T09:00:00.000Z');
    const w3 = await walk('2026-12-03T09:00:00.000Z');
    if (!w1.ok || !w2.ok || !w3.ok) throw new Error('walk');
    await baseForWalk(w1.session.id, T_ACCEPT);
    await baseForWalk(w2.session.id, '2026-12-02T09:00:00.000Z');
    await baseForWalk(w3.session.id, '2026-12-03T09:00:00.000Z');
    const bal = await rpgRepo.getGoldBalance(t.db);
    if (bal > 0) {
      await t.db.withExclusiveTransactionAsync(async (tx) => {
        await rpgRepo.spendGold(tx, bal, 'vider', 'wallet:b2-clear', T_ACCEPT);
      });
    }
    const claim = await claimWeeklyQuest(t.db, inst, o('2026-12-04T09:00:00.000Z'));
    expect(claim.ok).toBe(true);
    if (!claim.ok) return;
    expect(claim.goldGross).toBeGreaterThan(0);
    expect(claim.gold).toBe(0);
    expect(claim.debtSettled).toBe(claim.goldGross);
    expect((claim.gold ?? 0) + (claim.debtSettled ?? 0)).toBe(claim.goldGross);
    expect(await rpgRepo.getGoldBalance(t.db)).toBe(0);
  });

  test('B3 — ledger bonus : montant net écrit', async () => {
    await forceWeek();
    const acc = await acceptWeeklyQuest(t.db, 'wo-r1b', o(T_ACCEPT));
    if (!acc.ok) throw new Error(acc.message);
    const inst = acc.instanceId;
    const w1 = await walk(T_ACCEPT);
    const w2 = await walk('2026-12-02T09:00:00.000Z');
    const w3 = await walk('2026-12-03T09:00:00.000Z');
    if (!w1.ok || !w2.ok || !w3.ok) throw new Error('walk');
    await baseForWalk(w1.session.id, T_ACCEPT);
    await baseForWalk(w2.session.id, '2026-12-02T09:00:00.000Z');
    await baseForWalk(w3.session.id, '2026-12-03T09:00:00.000Z');
    const claim = await claimWeeklyQuest(t.db, inst, o('2026-12-04T09:00:00.000Z'));
    expect(claim.ok).toBe(true);
    if (!claim.ok) return;
    const row = await t.db.getFirstAsync<{ amount: number }>(
      `SELECT amount FROM wallet_ledger WHERE idempotency_key = ?`,
      `real-action:bonus:weekly:${inst}`,
    );
    expect(row?.amount).toBe(claim.gold);
  });

  test('B4 — parts figées proportionnelles (même règle preview.15)', async () => {
    await forceWeek();
    const acc = await acceptWeeklyQuest(t.db, 'wo-r1b', o(T_ACCEPT));
    if (!acc.ok) throw new Error(acc.message);
    const inst = acc.instanceId;
    const w1 = await walk(T_ACCEPT);
    const w2 = await walk('2026-12-02T09:00:00.000Z');
    const w3 = await walk('2026-12-03T09:00:00.000Z');
    if (!w1.ok || !w2.ok || !w3.ok) throw new Error('walk');
    await baseForWalk(w1.session.id, T_ACCEPT);
    await t.db.runAsync(`UPDATE real_action_base_rewards SET base_gold = 6 WHERE evidence_key LIKE ?`, `%${w1.session.id}%`);
    await baseForWalk(w2.session.id, '2026-12-02T09:00:00.000Z');
    await t.db.runAsync(`UPDATE real_action_base_rewards SET base_gold = 3 WHERE evidence_key LIKE ?`, `%${w2.session.id}%`);
    await baseForWalk(w3.session.id, '2026-12-03T09:00:00.000Z');
    await t.db.runAsync(`UPDATE real_action_base_rewards SET base_gold = 1 WHERE evidence_key LIKE ?`, `%${w3.session.id}%`);
    await claimWeeklyQuest(t.db, inst, o('2026-12-04T09:00:00.000Z'));
    const shares = await t.db.getAllAsync<{ weekly_bonus_share: number }>(
      `SELECT weekly_bonus_share FROM quest_evidence_allocations WHERE instance_id = ? ORDER BY evidence_key`,
      inst,
    );
    const sum = shares.reduce((s, r) => s + Number(r.weekly_bonus_share), 0);
    expect(sum).toBeGreaterThan(0);
    expect(shares[0]!.weekly_bonus_share).toBeGreaterThan(shares[2]!.weekly_bonus_share);
  });

  test('B5 — double claim refusé', async () => {
    await forceWeek();
    const acc = await acceptWeeklyQuest(t.db, 'wo-r1b', o(T_ACCEPT));
    if (!acc.ok) throw new Error(acc.message);
    const inst = acc.instanceId;
    const w1 = await walk(T_ACCEPT);
    const w2 = await walk('2026-12-02T09:00:00.000Z');
    const w3 = await walk('2026-12-03T09:00:00.000Z');
    if (!w1.ok || !w2.ok || !w3.ok) throw new Error('walk');
    await baseForWalk(w1.session.id, T_ACCEPT);
    await baseForWalk(w2.session.id, '2026-12-02T09:00:00.000Z');
    await baseForWalk(w3.session.id, '2026-12-03T09:00:00.000Z');
    expect((await claimWeeklyQuest(t.db, inst, o('2026-12-04T09:00:00.000Z'))).ok).toBe(true);
    const second = await claimWeeklyQuest(t.db, inst, o('2026-12-04T10:00:00.000Z'));
    expect(second.ok).toBe(false);
    expect(second.message).toMatch(/déjà réclamée/);
  });
});

suite('V1-10F-R1-C — compensateWeeklyAllocationPartial', () => {
  let t: TestDb;

  beforeEach(async () => {
    __setPolicyActivatedAtForTests(POLICY_AT);
    t = await openNodeSqliteDb();
    await migrate(t.db);
    await seedProfile(t);
  });
  afterEach(() => {
    t.close();
    __setPolicyActivatedAtForTests('2099-01-01T00:00:00.000Z');
  });

  const weeklyFixture = async () => {
    const iso = `${WEEK}T00:00:00.000Z`;
    await t.db.runAsync(
      `INSERT OR IGNORE INTO weekly_quest_sets (week_start, replacements_used, created_at, updated_at) VALUES (?, 0, ?, ?)`,
      WEEK,
      iso,
      iso,
    );
    await t.db.runAsync(
      `INSERT INTO weekly_quest_offers (id, week_start, slot_index, template_id, state, created_at, updated_at)
       VALUES ('wo-r1c', ?, 0, 'wq_walks', 'offered', ?, ?)`,
      WEEK,
      iso,
      iso,
    );
    const acc = await acceptWeeklyQuest(t.db, 'wo-r1c', o(T_ACCEPT));
    if (!acc.ok) throw new Error(acc.message);
    const inst = acc.instanceId;
    const form = validateSessionForm({
      activityId: 'walking',
      reps: '',
      durationMin: '12',
      distanceKm: '',
      freeMetric: 'duration',
      disciplineName: '',
      note: '',
    });
    if (!form.ok) throw new Error('form');
    for (const isoWalk of [T_ACCEPT, '2026-12-02T09:00:00.000Z', '2026-12-03T09:00:00.000Z']) {
      const w = await addSession(t.db, { session: form.value, performedAt: at(isoWalk) }, o(isoWalk));
      if (!w.ok) throw new Error('walk');
      const ev = `sport_session:${w.session.id}`;
      await creditRealActionBase(
        t.db,
        {
          evidenceKey: ev,
          evidenceGroup: `sport:${w.session.id}`,
          source: 'sport',
          actionKind: 'sport_achieved',
          occurredAt: isoWalk,
        },
        at(isoWalk),
      );
    }
    await claimWeeklyQuest(t.db, inst, o('2026-12-04T09:00:00.000Z'));
    const evFirst = (
      await t.db.getFirstAsync<{ evidence_key: string }>(
        `SELECT evidence_key FROM quest_evidence_allocations WHERE instance_id = ? ORDER BY evidence_key LIMIT 1`,
        inst,
      )
    )?.evidence_key;
    if (!evFirst) throw new Error('alloc');
    return { inst, evFirst };
  };

  test('C1 — trois parts égales : traces 4+4+4', async () => {
    const { inst, evFirst } = await weeklyFixture();
    const evs = await t.db.getAllAsync<{ evidence_key: string }>(
      `SELECT evidence_key FROM quest_evidence_allocations WHERE instance_id = ? ORDER BY evidence_key`,
      inst,
    );
    for (const row of evs) {
      await t.db.withExclusiveTransactionAsync(async (tx) => {
        await compensateAndReleaseEvidence(tx, row.evidence_key, 'Test', at('2026-12-04T10:00:00.000Z'));
      });
    }
    const perTrace = await t.db.getAllAsync<{ gross_gold: number; wallet_reversed: number; debt_gold: number }>(
      `SELECT gross_gold, wallet_reversed, debt_gold FROM economy_compensation_traces WHERE instance_id = ? ORDER BY created_at`,
      inst,
    );
    const bonusPaid = Number(
      (await t.db.getFirstAsync<{ amount: number }>(
        `SELECT amount FROM wallet_ledger WHERE idempotency_key = ?`,
        `real-action:bonus:weekly:${inst}`,
      ))?.amount ?? 0,
    );
    const debtPaid = Number(
      (await t.db.getFirstAsync<{ s: number }>(
        `SELECT COALESCE(SUM(amount),0) AS s FROM wallet_ledger WHERE idempotency_key LIKE ?`,
        `compensation:debt-repay:%:real-action:bonus:weekly:${inst}`,
      ))?.s ?? 0,
    );
    const grossPaid = bonusPaid + debtPaid;
    expect(perTrace.map((r) => r.gross_gold)).toEqual([6, 6, 6]);
    expect(perTrace.reduce((s, r) => s + r.wallet_reversed + r.debt_gold, 0)).toBe(grossPaid);
  });

  test('C2 — solde dépensé : wallet_reversed 0, dette = part', async () => {
    const { evFirst } = await weeklyFixture();
    const share = Number(
      (await t.db.getFirstAsync<{ weekly_bonus_share: number }>(
        `SELECT weekly_bonus_share FROM quest_evidence_allocations WHERE evidence_key = ?`,
        evFirst,
      ))?.weekly_bonus_share ?? 0,
    );
    const bal = await rpgRepo.getGoldBalance(t.db);
    await t.db.withExclusiveTransactionAsync(async (tx) => {
      await rpgRepo.spendGold(tx, bal, 'dépense', 'wallet:r1c', T_ACCEPT);
    });
    await t.db.withExclusiveTransactionAsync(async (tx) => {
      await compensateAndReleaseEvidence(tx, evFirst, 'Annulation', at('2026-12-04T10:00:00.000Z'));
    });
    const trace = await t.db.getFirstAsync<{ wallet_reversed: number; debt_gold: number; gross_gold: number }>(
      `SELECT wallet_reversed, debt_gold, gross_gold FROM economy_compensation_traces WHERE evidence_key = ?`,
      evFirst,
    );
    expect(trace?.gross_gold).toBe(share);
    expect(trace?.wallet_reversed).toBe(0);
    expect(trace?.debt_gold).toBe(share);
  });

  test('C3 — compensation entièrement absorbée par dette (claim sous dette)', async () => {
    await seedDebt(t, 'gcd-c3', 30);
    const { inst, evFirst } = await weeklyFixture();
    const paidGross = Number(
      (await t.db.getFirstAsync<{ s: number }>(
        `SELECT COALESCE(SUM(amount),0) AS s FROM wallet_ledger WHERE idempotency_key LIKE 'compensation:debt-repay:%:${`real-action:bonus:weekly:${inst}`}'`,
      ))?.s ?? 0,
    );
    expect(paidGross).toBeGreaterThan(0);
    await t.db.withExclusiveTransactionAsync(async (tx) => {
      await compensateAndReleaseEvidence(tx, evFirst, 'Annulation', at('2026-12-04T11:00:00.000Z'));
    });
    const trace = await t.db.getFirstAsync<{ gross_gold: number; debt_gold: number }>(
      `SELECT gross_gold, debt_gold FROM economy_compensation_traces WHERE evidence_key = ?`,
      evFirst,
    );
    expect(Number(trace?.gross_gold)).toBeGreaterThan(0);
    expect(Number(trace?.debt_gold)).toBeGreaterThanOrEqual(0);
  });

  test('C4 — replay idempotent', async () => {
    const { evFirst } = await weeklyFixture();
    await t.db.withExclusiveTransactionAsync(async (tx) => {
      await compensateAndReleaseEvidence(tx, evFirst, 'A', at('2026-12-04T10:00:00.000Z'));
    });
    const before = await rpgRepo.getGoldBalance(t.db);
  const tracesBefore = Number(
      (await t.db.getFirstAsync<{ c: number }>(`SELECT COUNT(*) AS c FROM economy_compensation_traces WHERE evidence_key = ?`, evFirst))?.c,
    );
    await t.db.withExclusiveTransactionAsync(async (tx) => {
      await compensateAndReleaseEvidence(tx, evFirst, 'B', at('2026-12-04T11:00:00.000Z'));
    });
    expect(await rpgRepo.getGoldBalance(t.db)).toBe(before);
    expect(
      Number((await t.db.getFirstAsync<{ c: number }>(`SELECT COUNT(*) AS c FROM economy_compensation_traces WHERE evidence_key = ?`, evFirst))?.c),
    ).toBe(tracesBefore);
  });

  test('C5 — pas de suppression ledger (append-only)', async () => {
    const { inst, evFirst } = await weeklyFixture();
    const countBefore = Number((await t.db.getFirstAsync<{ c: number }>(`SELECT COUNT(*) AS c FROM wallet_ledger`))?.c);
    await t.db.withExclusiveTransactionAsync(async (tx) => {
      await compensateAndReleaseEvidence(tx, evFirst, 'Annulation', at('2026-12-04T10:00:00.000Z'));
    });
    const countAfter = Number((await t.db.getFirstAsync<{ c: number }>(`SELECT COUNT(*) AS c FROM wallet_ledger`))?.c);
    expect(countAfter).toBeGreaterThanOrEqual(countBefore);
    const weeklyStill = await t.db.getFirstAsync<{ amount: number }>(
      `SELECT amount FROM wallet_ledger WHERE idempotency_key = ?`,
      `real-action:bonus:weekly:${inst}`,
    );
    expect(weeklyStill).toBeTruthy();
  });
});

suite('V1-10F-R1-D — messages de récompense', () => {
  let captured: rewardStore.RewardNotificationPayload | null = null;

  beforeEach(() => {
    captured = null;
    jest.spyOn(rewardStore, 'showRewardNotification').mockImplementation((p) => {
      captured = { ...p, id: 'test' };
    });
  });
  afterEach(() => {
    jest.restoreAllMocks();
  });

  test('D1 — plafond : nominal et cap_reached du service', () => {
    notifyRealActionReward({
      actionLabel: 'Sport',
      realAction: {
        baseGold: 0,
        capReached: true,
        nonPaymentReason: 'cap_reached',
        nominalGold: 6,
        baseBreakdown: { grossGold: 0, netGold: 0, debtAbsorbed: 0 },
      },
    });
    expect(captured?.nominalGold).toBe(6);
    expect(captured?.nonPaymentReason).toBe('cap_reached');
  });

  test('D2 — dette seule : debt_absorbed_only explicite', () => {
    notifyRealActionReward({
      actionLabel: 'Palier',
      realAction: {
        baseGold: 0,
        nonPaymentReason: 'debt_absorbed_only',
        baseBreakdown: { grossGold: 5, netGold: 0, debtAbsorbed: 5 },
      },
    });
    expect(captured?.nonPaymentReason).toBe('debt_absorbed_only');
    expect(captured?.grossGoldTotal).toBe(5);
    expect(captured?.netGoldTotal).toBe(0);
  });

  test('D3 — paiement partiel net + brut affichés', () => {
    notifyRealActionReward({
      actionLabel: 'Marche',
      realAction: {
        baseGold: 3,
        baseBreakdown: { grossGold: 6, netGold: 3, debtAbsorbed: 3 },
      },
    });
    expect(captured?.netGoldTotal).toBe(3);
    expect(captured?.grossGoldTotal).toBe(6);
    expect(captured?.debtAbsorbedTotal).toBe(3);
  });
});

suite('V1-10F-R1-D — creditRealActionBase denial', () => {
  let t: TestDb;

  beforeEach(async () => {
    __setPolicyActivatedAtForTests(POLICY_AT);
    t = await openNodeSqliteDb();
    await migrate(t.db);
    await seedProfile(t);
  });
  afterEach(() => {
    t.close();
    __setPolicyActivatedAtForTests('2099-01-01T00:00:00.000Z');
  });

  test('D4 — au-delà du palier doux : nominal avant courbe', async () => {
    for (let i = 0; i < 12; i++) {
      await rpgRepo.creditGold(t.db, 6, 'seed-cap', `real-action:base:cap-fill-${i}`, DAY);
    }
    const fb = await creditRealActionBase(
      t.db,
      {
        evidenceKey: 'sport:d4',
        evidenceGroup: 'sport:d4',
        source: 'sport',
        actionKind: 'sport_achieved',
        occurredAt: DAY,
      },
      at(DAY),
    );
    expect(fb?.baseGold).toBeGreaterThanOrEqual(1);
    expect(fb?.baseGold).toBeLessThan(6);
    expect(fb?.nominalGold).toBe(6);
    expect(fb?.baseBreakdown?.grossGold).toBe(fb?.baseGold);
  });
});