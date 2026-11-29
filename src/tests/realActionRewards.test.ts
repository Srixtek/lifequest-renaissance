import { REAL_ACTION_BASE_GOLD } from '../domain/services/realActionRewardPolicy';
import { __setPolicyActivatedAtForTests } from '../domain/services/realActionPolicyActivation';
import { SHARED_DAILY_GOLD_CAP } from '../domain/services/goldDailyCap';
import {
  acceptDailyQuest,
  getDailyQuestBlock,
} from '../domain/services/dailyQuestService';
import {
  abandonRenewableQuest,
  claimRenewableQuest,
} from '../domain/services/renewableQuestService';
import { addCall, addContact } from '../domain/services/prochesTrackerService';
import { confirmDiversActivity, getDiversDashboard } from '../domain/services/diversTrackerService';
import { addSession, cancelSession, setSportGoal } from '../domain/services/sportTrackerService';
import { validateSessionForm, type SessionFormInput } from '../domain/rules/sport';
import { hasBaseReward } from '../domain/services/realActionRewardService';
import { nodeSqliteAvailable, openNodeSqliteDb, type TestDb } from './helpers/nodeSqliteDb';

const suite = nodeSqliteAvailable() ? describe : describe.skip;
const TZ = 'Europe/Paris';
const at = (iso: string) => new Date(iso);
const o = (iso: string) => ({ timeZone: TZ, dayStartHour: 4, now: at(iso) });
const REAL_ACTION_POLICY_ACTIVATED_AT = '2026-03-01T00:00:00.000Z';
const D1 = '2026-03-11';
const T_ACCEPT = '2026-03-11T08:00:00.000Z';
const T_ACT = '2026-03-11T08:35:00.000Z';
const T_CLAIM = '2026-03-11T09:00:00.000Z';

suite('V1-06I-A — récompenses actions réelles', () => {
  let t: TestDb;
  beforeEach(async () => {
    __setPolicyActivatedAtForTests(REAL_ACTION_POLICY_ACTIVATED_AT);
    t = await openNodeSqliteDb();
  });
  afterEach(() => {
    t.close();
    __setPolicyActivatedAtForTests('2099-01-01T00:00:00.000Z');
  });

  const gold = async () =>
    Number(
      (await t.db.getFirstAsync<{ s: number }>(`SELECT COALESCE(SUM(amount),0) AS s FROM wallet_ledger WHERE resource='gold'`))?.s ?? 0,
    );

  const forceOffer = async (templateId: string, params: Record<string, unknown> = {}) => {
    await t.db.runAsync(
      `INSERT OR IGNORE INTO daily_quest_sets (local_date, replacements_used, created_at, updated_at) VALUES (?, 0, ?, ?)`,
      D1,
      T_ACCEPT,
      T_ACCEPT,
    );
    const offerId = `off-${D1}-${templateId}`;
    await t.db.runAsync(
      `INSERT INTO daily_quest_offers (id, local_date, slot_index, template_id, params_json, state, created_at, updated_at)
       VALUES (?, ?, 0, ?, ?, 'offered', ?, ?)`,
      offerId,
      D1,
      templateId,
      JSON.stringify(params),
      T_ACCEPT,
      T_ACCEPT,
    );
    return offerId;
  };

  const sessionForm = (activityId: SessionFormInput['activityId'], patch: Partial<SessionFormInput> = {}) => {
    const v = validateSessionForm({
      activityId,
      reps: '',
      durationMin: '',
      distanceKm: '',
      freeMetric: 'duration',
      disciplineName: '',
      note: '',
      ...patch,
    });
    if (!v.ok) throw new Error('form');
    return v.value;
  };
  const walk = async (min: string, performed: string) =>
    addSession(t.db, { session: sessionForm('walking', { durationMin: min }), performedAt: at(performed) }, o(performed));

  test('1 — marche sans quête : or de base au ledger', async () => {
    const r = await walk('15', '2026-03-11T09:00:00Z');
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.realAction?.baseGold).toBe(REAL_ACTION_BASE_GOLD.sport_walk_free);
    expect(await gold()).toBe(REAL_ACTION_BASE_GOLD.sport_walk_free);
    expect(await hasBaseReward(t.db, `sport_session:${r.session.id}`)).toBe(true);
  });

  test('2 — marche + quête du jour : base puis bonus ×2', async () => {
    const goal = await setSportGoal(t.db, { activityId: 'walking', metric: 'duration_sec', target: 600 }, o(T_ACT));
    if (!goal.ok || !goal.goal) throw new Error('goal');
    const offerId = await forceOffer('dq_sport_walking', {
      activityId: 'walking',
      goalId: goal.goal.id,
      goalMetric: 'duration_sec',
      goalTarget: 600,
    });
    const acc = await acceptDailyQuest(t.db, offerId, o(T_ACCEPT));
    expect(acc.ok).toBe(true);
    if (!acc.ok) throw new Error('accept');
    const s = await addSession(
      t.db,
      {
        session: sessionForm('walking', { durationMin: '12' }),
        performedAt: at(T_ACT),
        outcome: 'achieved',
        goalId: goal.goal.id,
      },
      o(T_ACT),
    );
    expect(s.ok).toBe(true);
    if (!s.ok) return;
    const base = REAL_ACTION_BASE_GOLD.sport_achieved;
    expect(await gold()).toBe(base);
    const claim = await claimRenewableQuest(t.db, acc.instanceId, at(T_CLAIM));
    expect(claim.ok).toBe(true);
    expect(claim.gold).toBe(base);
    expect(await gold()).toBe(base * 2);
  });

  test('3 — quête abandonnée : conserve la base', async () => {
    const offerId = await forceOffer('dq_proches_call');
    const acc = await acceptDailyQuest(t.db, offerId, o(T_ACCEPT));
    if (!acc.ok) throw new Error('accept');
    const c = await addContact(t.db, { name: 'A' }, o(T_ACT));
    if (!c.ok) throw new Error('contact');
    await addCall(t.db, { contactId: c.contact.id, calledAt: at(T_ACT) }, o(T_ACT));
    expect(await gold()).toBe(REAL_ACTION_BASE_GOLD.proches_call);
    const ab = await abandonRenewableQuest(t.db, acc.instanceId, at(T_CLAIM));
    expect(ab.ok).toBe(true);
    expect(await gold()).toBe(REAL_ACTION_BASE_GOLD.proches_call);
  });

  test('4 — idempotence base (double clientRequestId)', async () => {
    const req = 'walk-once';
    const r1 = await addSession(
      t.db,
      { session: sessionForm('walking', { durationMin: '20' }), performedAt: at(T_ACT), clientRequestId: req },
      o(T_ACT),
    );
    const r2 = await addSession(
      t.db,
      { session: sessionForm('walking', { durationMin: '20' }), performedAt: at(T_ACT), clientRequestId: req },
      o(T_ACT),
    );
    expect(r1.ok && r2.ok).toBe(true);
    expect(await gold()).toBe(REAL_ACTION_BASE_GOLD.sport_walk_free);
  });

  test('5 — échec sport : pas de base', async () => {
    const goal = await setSportGoal(t.db, { activityId: 'pushups', metric: 'reps', target: 20 }, o(T_ACT));
    if (!goal.ok || !goal.goal) throw new Error('goal');
    await addSession(
      t.db,
      { session: sessionForm('pushups', { reps: '10' }), performedAt: at(T_ACT), outcome: 'failed', goalId: goal.goal.id },
      o(T_ACT),
    );
    expect(await gold()).toBe(0);
  });

  test('6 — divers confirmé : base ledger', async () => {
    const dash = await getDiversDashboard(t.db, o(T_ACT));
    const act = dash.suggestions[0]?.activityId;
    if (!act) throw new Error('suggestion');
    const r = await confirmDiversActivity(t.db, act, 'dv1', o(T_ACT));
    expect(r.ok).toBe(true);
  if (!r.ok) return;
    expect(r.realAction?.baseGold).toBe(REAL_ACTION_BASE_GOLD.divers_activity);
    expect(await gold()).toBe(REAL_ACTION_BASE_GOLD.divers_activity);
  });

  test('7 — preuve avant activation politique : pas de base', async () => {
    const r = await walk('15', '2026-02-28T09:00:00Z');
    expect(r.ok).toBe(true);
    expect(await gold()).toBe(0);
    expect(r.ok && (await hasBaseReward(t.db, `sport_session:${r.session.id}`))).toBe(false);
    expect('2026-02-28T09:00:00Z' < REAL_ACTION_POLICY_ACTIVATED_AT).toBe(true);
  });

  test('8 — quête legacy (acceptée avant politique) : paiement intégral', async () => {
    const inst = `rnw_legacy_${Date.now()}`;
    const legacyAccept = '2026-02-20T10:00:00Z';
    await t.db.runAsync(
      `INSERT INTO renewable_quest_instances (id, template_id, category, status, reward_gold, progress_json, accepted_at, created_at, updated_at)
       VALUES (?, 'dq_proches_call', 'habitudes', 'active', 8, ?, ?, ?, ?)`,
      inst,
      JSON.stringify({ dailyOfferId: 'legacy-offer', dailyParams: {} }),
      legacyAccept,
      legacyAccept,
      legacyAccept,
    );
    const c = await addContact(t.db, { name: 'L' }, o(T_ACT));
    if (!c.ok) throw new Error('contact');
    await addCall(t.db, { contactId: c.contact.id, calledAt: at(T_ACT) }, o(T_ACT));
    const claim = await claimRenewableQuest(t.db, inst, at(T_CLAIM));
    expect(claim.ok).toBe(true);
    expect((claim.gold ?? 0)).toBe(8);
    expect(await gold()).toBe(8 + REAL_ACTION_BASE_GOLD.proches_call);
  });

  test('9 — plafond journalier partagé avec base', async () => {
    await t.db.runAsync(
      `INSERT INTO wallet_ledger (id, resource, amount, reason, idempotency_key, created_at)
       VALUES ('cap1','gold',?, 'seed', 'real-action:seed', ?)`,
      SHARED_DAILY_GOLD_CAP,
      T_ACT,
    );
    const r = await walk('15', T_ACT);
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.realAction?.baseGold ?? 0).toBeGreaterThanOrEqual(1);
    expect(await gold()).toBeGreaterThan(SHARED_DAILY_GOLD_CAP);
  });

  test('10 — double paiement quête : un seul bonus', async () => {
    const offerId = await forceOffer('dq_proches_call');
    const acc = await acceptDailyQuest(t.db, offerId, o(T_ACCEPT));
    if (!acc.ok) throw new Error('accept');
    const c = await addContact(t.db, { name: 'B' }, o(T_ACT));
    if (!c.ok) throw new Error('contact');
    await addCall(t.db, { contactId: c.contact.id, calledAt: at(T_ACT) }, o(T_ACT));
    const c1 = await claimRenewableQuest(t.db, acc.instanceId, at(T_CLAIM));
    expect(c1.ok).toBe(true);
    const c2 = await claimRenewableQuest(t.db, acc.instanceId, at(T_CLAIM));
    expect(c2.ok).toBe(false);
    expect(await gold()).toBe(REAL_ACTION_BASE_GOLD.proches_call * 2);
  });

  test('11 — mission limite atteinte : marche récompensée sans slot', async () => {
    for (let i = 0; i < 3; i++) {
      const oid = await forceOffer(i === 0 ? 'dq_proches_call' : i === 1 ? 'dq_divers_activity' : 'dq_sport_walking');
      await acceptDailyQuest(t.db, oid, o(T_ACCEPT));
    }
    const r = await walk('12', T_ACT);
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.realAction?.baseGold).toBe(REAL_ACTION_BASE_GOLD.sport_walk_free);
  });

  test('12 — annulation après base : compensation et cancel OK', async () => {
    const r = await walk('15', T_ACT);
    if (!r.ok) throw new Error('walk');
    const before = await gold();
    const c = await cancelSession(t.db, r.session.id, o(T_ACT));
    expect(c.ok).toBe(true);
    expect(c.ok && (c.compensation?.reversedGold ?? 0)).toBeGreaterThan(0);
    expect(await gold()).toBeLessThan(before);
  });

  test('13 — restore wallet : clés real-action', async () => {
    await walk('15', T_ACT);
    const sum = await gold();
    const keys = await t.db.getAllAsync<{ idempotency_key: string }>(
      `SELECT idempotency_key FROM wallet_ledger WHERE idempotency_key LIKE 'real-action:%'`,
    );
    expect(keys.length).toBeGreaterThan(0);
    expect(sum).toBeGreaterThan(0);
  });

  test('14 — objectif atteint : base sport_achieved', async () => {
    const goal = await setSportGoal(t.db, { activityId: 'walking', metric: 'duration_sec', target: 600 }, o(T_ACT));
    if (!goal.ok || !goal.goal) throw new Error('goal');
    const r = await addSession(
      t.db,
      { session: sessionForm('walking', { durationMin: '12' }), performedAt: at(T_ACT), outcome: 'achieved', goalId: goal.goal.id },
      o(T_ACT),
    );
    expect(r.ok && r.realAction?.baseGold).toBe(REAL_ACTION_BASE_GOLD.sport_achieved);
  });

  test('15 — marche courte libre : pas de base', async () => {
    const r = await walk('5', T_ACT);
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.realAction?.baseGold ?? 0).toBe(0);
    expect(await gold()).toBe(0);
  });

  test('16 — historique wallet : montants réels, pas seulement les clés', async () => {
    const c = await addContact(t.db, { name: 'Z' }, o(T_ACT));
    if (!c.ok) throw new Error('contact');
    await addCall(t.db, { contactId: c.contact.id, calledAt: at(T_ACT) }, o(T_ACT));
    const rows = await t.db.getAllAsync<{ amount: number; idempotency_key: string }>(
      `SELECT amount, idempotency_key FROM wallet_ledger WHERE resource='gold' ORDER BY rowid`,
    );
    expect(rows.some((x) => x.amount === REAL_ACTION_BASE_GOLD.proches_call && x.idempotency_key.startsWith('real-action:base:'))).toBe(
      true,
    );
  });
});