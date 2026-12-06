import { migrate } from '../data/db/client';
import * as rpgRepo from '../data/db/repositories/rpgRepo';
import {
  computeSharedGoldGrant,
  SHARED_DAILY_GOLD_ABSOLUTE_MAX,
  SHARED_DAILY_GOLD_SOFT_CAP,
} from '../domain/services/goldDailyCap';
import { compareCapStrategiesForProfile, strategyD_finiteAbsoluteMax } from '../domain/economy/capStrategyCompare';
import {
  confirmDiversActivity,
} from '../domain/services/diversTrackerService';
import { DIVERS_MAX_REWARDED_BASE_PER_DAY } from '../domain/economy/diversEconomyLimits';
import { REAL_ACTION_BASE_GOLD } from '../domain/services/realActionRewardPolicy';
import {
  pornStepConfiguredGold,
  stepsReachedForPolicy,
} from '../domain/rules/pornMain';
import {
  claimPornRewards,
  closePornMainVoluntary,
  startPornMainSession,
} from '../domain/services/pornTrackerService';
import { __setPolicyActivatedAtForTests } from '../domain/services/realActionPolicyActivation';
import { nodeSqliteAvailable, openNodeSqliteDb } from './helpers/nodeSqliteDb';
import * as profileRepo from '../data/db/repositories/profileRepo';

const suite = nodeSqliteAvailable() ? describe : describe.skip;
const TZ = 'Europe/Paris';
const POLICY_AT = '2026-01-01T00:00:00.000Z';

suite('V1-11F-0 — checkpoint économique', () => {
  beforeEach(() => __setPolicyActivatedAtForTests(POLICY_AT));
  afterEach(() => __setPolicyActivatedAtForTests('2099-01-01T00:00:00.000Z'));

  test('0A — prod : courbe B bornée à SHARED_DAILY_GOLD_ABSOLUTE_MAX', () => {
    const compare = compareCapStrategiesForProfile(40, 2, 1);
    const b = compare.find((c) => c.strategy === 'B_progressive_shared')!;
    const d = compare.find((c) => c.strategy === 'D_finite_absolute_max')!;
    expect(d.totalCredited).toBeLessThanOrEqual(SHARED_DAILY_GOLD_ABSOLUTE_MAX);
    expect(strategyD_finiteAbsoluteMax(6, SHARED_DAILY_GOLD_ABSOLUTE_MAX - 1)).toBe(1);
    expect(computeSharedGoldGrant(10, SHARED_DAILY_GOLD_ABSOLUTE_MAX)).toBe(0);
    expect(b.totalCredited).toBeGreaterThan(SHARED_DAILY_GOLD_SOFT_CAP);
  });

  test('0B — mixed_v1 paliers espacés + anti redémarrage même jour', async () => {
    expect(pornStepConfiguredGold(1, 'mixed_v1')).toBe(2);
    expect(pornStepConfiguredGold(13, 'mixed_v1')).toBe(6);
    const t = await openNodeSqliteDb();
    await migrate(t.db);
    await profileRepo.upsertProfile(t.db, {
      id: 'pf',
      pseudo: 'T',
      classId: 'rodeur',
      tone: 'fantasy',
      dayStartHour: 4,
      timezone: TZ,
      createdAt: POLICY_AT,
      onboardingDone: true,
    });
    const start = new Date('2026-06-01T10:00:00.000Z');
    const dur = 95 * 60;
    const s1 = await startPornMainSession(t.db, start);
    expect(s1.ok).toBe(true);
    if (!s1.ok) throw new Error('s1');
    const end1 = new Date(start.getTime() + dur * 1000);
    await closePornMainVoluntary(t.db, { now: end1 });
    const c1 = await claimPornRewards(t.db, { confirmed: true, sessionId: s1.session.id, now: end1 });
    expect(c1.ok).toBe(true);

    const s2 = await startPornMainSession(t.db, end1);
    expect(s2.ok).toBe(true);
    if (!s2.ok) throw new Error('s2');
    const end2 = new Date(end1.getTime() + dur * 1000);
    await closePornMainVoluntary(t.db, { now: end2 });
    const c2 = await claimPornRewards(t.db, { confirmed: true, sessionId: s2.session.id, now: end2 });
    expect(c2.ok).toBe(true);
    if (c1.ok && c2.ok) {
      const steps1 = c1.stepsValidated ?? 0;
      const steps2 = c2.stepsValidated ?? 0;
      const continuous = stepsReachedForPolicy(dur * 2, 'mixed_v1');
      expect(steps1 + steps2).toBe(continuous);
      expect(steps1).toBe(3);
      expect(steps2).toBe(Math.max(0, continuous - 3));
    }
    t.close();
  });

  test.each([3, 10, 30, 100])('0C — divers %i libellés : max %i or base', async (labelCount) => {
    const t = await openNodeSqliteDb();
    await migrate(t.db);
    await profileRepo.upsertProfile(t.db, {
      id: 'dv',
      pseudo: 'T',
      classId: 'rodeur',
      tone: 'fantasy',
      dayStartHour: 4,
      timezone: TZ,
      createdAt: POLICY_AT,
      onboardingDone: true,
    });
    const o = { timeZone: TZ, dayStartHour: 4, now: new Date('2026-07-01T10:00:00.000Z'), allowCatalog: true };
    let completions = 0;
    for (let i = 0; i < labelCount; i++) {
      const r = await confirmDiversActivity(t.db, 'custom_other', `lbl-${labelCount}-${i}`, {
        ...o,
        customLabel: `Libelle-${i}`,
      });
      if (r.ok) completions += 1;
    }
    expect(completions).toBe(labelCount);
    const paid = await t.db.getFirstAsync<{ n: number }>(
      `SELECT COUNT(*) AS n FROM real_action_base_rewards WHERE source = 'divers' AND base_gold > 0`,
    );
    expect(Number(paid?.n ?? 0)).toBeLessThanOrEqual(DIVERS_MAX_REWARDED_BASE_PER_DAY);
    const gold = await rpgRepo.getGoldBalance(t.db);
    expect(gold).toBeLessThanOrEqual(
      DIVERS_MAX_REWARDED_BASE_PER_DAY * REAL_ACTION_BASE_GOLD.divers_activity,
    );
    t.close();
  });
});