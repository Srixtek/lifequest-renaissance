import { REAL_ACTION_BASE_GOLD } from '../domain/services/realActionRewardPolicy';
import { __setPolicyActivatedAtForTests } from '../domain/services/realActionPolicyActivation';
import {
  SHARED_DAILY_GOLD_CAP,
  SHARED_DAILY_GOLD_MIN_BEYOND_SOFT,
  computeSharedGoldGrant,
  getSharedGoldEarnedToday,
  utcDayStart,
} from '../domain/services/goldDailyCap';
import {
  applySportDailyTarget,
  buildAdaptiveEligibleTemplates,
  HABIT_DAILY_TEMPLATE_IDS,
} from '../domain/services/adaptiveDailyQuestService';
import { cancelSession, addSession, setSportGoal } from '../domain/services/sportTrackerService';
import { validateSessionForm } from '../domain/rules/sport';
import { resolveCtx } from '../domain/services/dailyQuestService';
import { nodeSqliteAvailable, openNodeSqliteDb, type TestDb } from './helpers/nodeSqliteDb';

const suite = nodeSqliteAvailable() ? describe : describe.skip;
const TZ = 'Europe/Paris';
const at = (iso: string) => new Date(iso);
const o = (iso: string) => ({ timeZone: TZ, dayStartHour: 4, now: at(iso) });
const POLICY_AT = '2026-03-01T00:00:00.000Z';
const T_ACT = '2026-03-11T09:00:00.000Z';

suite('V1-06J — économie et quêtes adaptatives', () => {
  let t: TestDb;
  beforeEach(async () => {
    __setPolicyActivatedAtForTests(POLICY_AT);
    t = await openNodeSqliteDb();
  });
  afterEach(() => {
    t.close();
    __setPolicyActivatedAtForTests('2099-01-01T00:00:00.000Z');
  });

  test('1 — politique v2 : montants de base', () => {
    expect(REAL_ACTION_BASE_GOLD.sport_achieved).toBe(6);
    expect(REAL_ACTION_BASE_GOLD.proches_call).toBe(4);
    expect(REAL_ACTION_BASE_GOLD.divers_activity).toBe(3);
    expect(REAL_ACTION_BASE_GOLD.screen_session).toBe(4);
  });

  test('2 — courbe progressive : au-delà de 50 or gagnés, grant minimal ≥ 1', () => {
    const grant = computeSharedGoldGrant(6, SHARED_DAILY_GOLD_CAP + 10);
    expect(grant).toBeGreaterThanOrEqual(SHARED_DAILY_GOLD_MIN_BEYOND_SOFT);
    expect(grant).toBeLessThan(6);
  });

  test('3 — sport : annulation après récompense compense et autorise cancel', async () => {
    const sessionForm = validateSessionForm({
      activityId: 'walking',
      reps: '',
      durationMin: '15',
      distanceKm: '',
      freeMetric: 'duration',
      disciplineName: '',
      note: '',
    });
    if (!sessionForm.ok) throw new Error('form');
    const r = await addSession(t.db, { session: sessionForm.value, performedAt: at(T_ACT) }, o(T_ACT));
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    const c = await cancelSession(t.db, r.session.id, o(T_ACT));
    expect(c.ok).toBe(true);
    expect(c.ok && (c.compensation?.reversedGold ?? 0)).toBeGreaterThan(0);
    const earned = await getSharedGoldEarnedToday(t.db, utcDayStart(at(T_ACT)));
    expect(earned).toBeGreaterThan(0);
  });

  test('4 — offres adaptatives : gabarits vape interdits masturbation / abstinence comptée', () => {
    const pool = Object.values(HABIT_DAILY_TEMPLATE_IDS).flat();
    expect(pool).not.toContain('rnw_vape_delay');
    expect(pool.some((id) => id.includes('masturb'))).toBe(false);
  });

  test('5 — objectif sport assoupli après bias négatif', () => {
    expect(applySportDailyTarget(100, -1)).toBeLessThan(100);
    expect(applySportDailyTarget(100, 1)).toBeGreaterThanOrEqual(100);
    expect(applySportDailyTarget(100, 1)).toBeLessThanOrEqual(110);
  });

  test('6 — buildAdaptiveEligibleTemplates retombe sur respiration sans habitude sport', async () => {
    const ctx = await resolveCtx(t.db, o('2026-03-11T08:00:00.000Z'));
    const eligible = await buildAdaptiveEligibleTemplates(t.db, ctx);
    expect(eligible.some((e) => e.id === 'dq_proches_call')).toBe(true);
  });

  test('7 — sport actif : objectif adaptatif dans les params d\'offre', async () => {
    const goal = await setSportGoal(
      t.db,
      { activityId: 'walking', metric: 'duration_sec', target: 600 },
      o('2026-03-11T08:00:00.000Z'),
    );
    expect(goal.ok).toBe(true);
    await t.db.runAsync(
      `INSERT INTO goal_definitions (id, title, kind, unit, weight, status, template_id, sensitive, follow_without_xp, category_id, created_at)
       VALUES ('g_sport_walk', 'Marche', 'duration', 'min', 1, 'active', 'sport_minutes', 0, 0, 'sport', '2026-03-01T00:00:00Z')`,
    );
    const ctx = await resolveCtx(t.db, o('2026-03-11T08:00:00.000Z'));
    const eligible = await buildAdaptiveEligibleTemplates(t.db, ctx);
    const walk = eligible.find((e) => e.id === 'dq_sport_walking');
    expect(walk?.params.goalTarget).toBeDefined();
  });
});