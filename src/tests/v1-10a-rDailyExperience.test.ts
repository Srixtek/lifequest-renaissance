import { migrate } from '../data/db/client';
import { DIVERS_ACTIVITY_IDS } from '../data/content/diversActivities';
import {
  cancelDiversCompletion,
  confirmDiversActivity,
  DIVERS_MAX_CONFIRMATIONS_PER_DAY,
  getDiversDashboard,
} from '../domain/services/diversTrackerService';
import {
  completeScreenChallenge,
  displayElapsedSec,
  getActiveChallenge,
  startChallengeSession,
} from '../domain/services/challengeService';
import { SCREEN_SESSION_MIN_SEC } from '../domain/services/realActionRewardPolicy';
import { alcoholLogicalDate } from '../domain/rules/alcohol';
import * as rpgRepo from '../data/db/repositories/rpgRepo';
import { __setPolicyActivatedAtForTests } from '../domain/services/realActionPolicyActivation';
import { nodeSqliteAvailable, openNodeSqliteDb, type TestDb } from './helpers/nodeSqliteDb';

const describeIf = nodeSqliteAvailable() ? describe : describe.skip;
const TZ = 'Europe/Paris';
const at = (iso: string) => new Date(iso);
const opts = { timeZone: TZ, dayStartHour: 4, now: at('2026-03-11T12:00:00.000Z') };
const DAY = '2026-03-11';

describeIf('V1-10A-R — Divers 3/jour par activité', () => {
  let t: TestDb;
  beforeEach(async () => {
    __setPolicyActivatedAtForTests('2020-01-01T00:00:00.000Z');
    t = await openNodeSqliteDb();
    await migrate(t.db);
  });
  afterEach(() => {
    t.close();
    __setPolicyActivatedAtForTests('2099-01-01T00:00:00.000Z');
  });

  test('même activité : 4e refusée, 3e OK', async () => {
    const act = DIVERS_ACTIVITY_IDS[0]!;
    for (let i = 0; i < 3; i++) {
      const r = await confirmDiversActivity(t.db, act, `d10r-${i}`, {
        ...opts,
        allowCatalog: true,
        explicitNew: i > 0,
      });
      expect(r.ok).toBe(true);
    }
    const fourth = await confirmDiversActivity(t.db, act, 'd10r-4', { ...opts, allowCatalog: true, explicitNew: true });
    expect(fourth.ok).toBe(false);
    if (!fourth.ok) expect(fourth.code).toBe('daily_limit');
  });

  test('activités indépendantes : 3+3 OK', async () => {
    const a = DIVERS_ACTIVITY_IDS[0]!;
    const b = DIVERS_ACTIVITY_IDS[1]!;
    for (let i = 0; i < DIVERS_MAX_CONFIRMATIONS_PER_DAY; i++) {
      expect(
        (await confirmDiversActivity(t.db, a, `a-${i}`, { ...opts, allowCatalog: true, explicitNew: i > 0 })).ok,
      ).toBe(true);
    }
    for (let i = 0; i < DIVERS_MAX_CONFIRMATIONS_PER_DAY; i++) {
      expect(
        (await confirmDiversActivity(t.db, b, `b-${i}`, { ...opts, allowCatalog: true, explicitNew: i > 0 })).ok,
      ).toBe(true);
    }
    const dash = await getDiversDashboard(t.db, opts);
    expect(dash.todayCompletions.filter((c) => c.status === 'active')).toHaveLength(6);
  });

  test('annulation libère un slot sur la même activité', async () => {
    const act = DIVERS_ACTIVITY_IDS[2]!;
    for (let i = 0; i < 3; i++) {
      await confirmDiversActivity(t.db, act, `c-${i}`, { ...opts, allowCatalog: true, explicitNew: i > 0 });
    }
    const blocked = await confirmDiversActivity(t.db, act, 'c-4', { ...opts, allowCatalog: true, explicitNew: true });
    expect(blocked.ok).toBe(false);
    const dash = await getDiversDashboard(t.db, opts);
    const first = dash.todayCompletions.find((c) => c.activityId === act && c.status === 'active');
    expect(first).toBeTruthy();
    const cancel = await cancelDiversCompletion(t.db, first!.id, opts);
    expect(cancel.ok).toBe(true);
    const after = await confirmDiversActivity(t.db, act, 'c-5', { ...opts, allowCatalog: true, explicitNew: true });
    expect(after.ok).toBe(true);
  });

  test('idempotence clientRequestId', async () => {
    const act = DIVERS_ACTIVITY_IDS[3]!;
    const r1 = await confirmDiversActivity(t.db, act, 'idem-1', { ...opts, allowCatalog: true });
    const r2 = await confirmDiversActivity(t.db, act, 'idem-1', { ...opts, allowCatalog: true });
    expect(r1.ok && r2.ok).toBe(true);
    if (r1.ok && r2.ok) {
      expect(r2.duplicate).toBe(true);
      expect(r2.completion.id).toBe(r1.completion.id);
    }
  });
});

describeIf('V1-10A-R — Sans écran chrono libre', () => {
  let t: TestDb;
  beforeEach(async () => {
    __setPolicyActivatedAtForTests('2020-01-01T00:00:00.000Z');
    t = await openNodeSqliteDb();
    await migrate(t.db);
  });
  afterEach(() => {
    t.close();
    __setPolicyActivatedAtForTests('2099-01-01T00:00:00.000Z');
  });

  test('démarrage sans cible + reprise elapsed', async () => {
    const started = await startChallengeSession(t.db, 'no_screen', null, {
      startedUtc: at('2026-03-11T08:00:00.000Z').toISOString(),
    });
    expect(started.ok).toBe(true);
    const active = await getActiveChallenge(t.db, 'no_screen');
    expect(active?.targetDurationSec).toBeNull();
    const elapsed = displayElapsedSec(active!, at('2026-03-11T08:20:00.000Z').getTime());
    expect(elapsed).toBe(20 * 60);
  });

  test('respecté >= 15 min crédite or', async () => {
    const startedAt = at('2026-03-11T10:00:00.000Z');
    const started = await startChallengeSession(t.db, 'no_screen', null, {
      startedUtc: startedAt.toISOString(),
    });
    expect(started.ok).toBe(true);
    const gold0 = await rpgRepo.getGoldBalance(t.db);
    const closed = await completeScreenChallenge(t.db, started.session.id, true);
    expect(closed.ok).toBe(true);
    if (!closed.ok) throw new Error('close');
    expect(closed.session.durationSec).toBeGreaterThanOrEqual(SCREEN_SESSION_MIN_SEC);
    expect(await rpgRepo.getGoldBalance(t.db)).toBeGreaterThan(gold0);
    expect(closed.realAction?.baseGold ?? 0).toBeGreaterThan(0);
  });

  test('session avec objectif conserve targetDurationSec', async () => {
    const started = await startChallengeSession(t.db, 'no_screen', 1800);
    expect(started.ok).toBe(true);
    expect(started.session.targetDurationSec).toBe(1800);
  });

  test('règle jour logique — 03:30 Paris compte veille (début 4 h)', () => {
    expect(alcoholLogicalDate(at('2026-03-11T02:30:00.000Z'), TZ, 4)).toBe('2026-03-10');
    expect(alcoholLogicalDate(at('2026-03-11T05:00:00.000Z'), TZ, 4)).toBe(DAY);
  });
});