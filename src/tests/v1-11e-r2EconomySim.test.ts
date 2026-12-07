import { migrate } from '../data/db/client';
import * as rpgRepo from '../data/db/repositories/rpgRepo';
import {
  allMixedV1TiersReached,
  compactTierTimeline,
  mixedV1MaxTierCount,
  nextStepInfo,
  stepsReachedForPolicy,
} from '../domain/rules/pornMain';
import {
  cancelDiversCompletion,
  confirmDiversActivity,
} from '../domain/services/diversTrackerService';
import { strategyD_finiteAbsoluteMax } from '../domain/economy/capStrategyCompare';
import { SHARED_DAILY_GOLD_ABSOLUTE_MAX } from '../domain/services/goldDailyCap';
import { completeScreenChallenge, startChallengeSession } from '../domain/services/challengeService';
import { SCREEN_SESSION_MIN_SEC } from '../domain/services/realActionRewardPolicy';
import { startPornMainSession, claimPornRewards, closePornMainVoluntary } from '../domain/services/pornTrackerService';
import { __setPolicyActivatedAtForTests } from '../domain/services/realActionPolicyActivation';
import { runSqliteProfileSim, SQLITE_SIM_NOMINALS } from '../simulation/economySim/sqliteProfileSim';
import { nodeSqliteAvailable, openNodeSqliteDb } from './helpers/nodeSqliteDb';
import * as profileRepo from '../data/db/repositories/profileRepo';

const suite = nodeSqliteAvailable() ? describe : describe.skip;
const TZ = 'Europe/Paris';
const POLICY_AT = '2026-01-01T00:00:00.000Z';

suite('V1-11E-R2 — économie & RPG sim', () => {
  beforeEach(() => __setPolicyActivatedAtForTests(POLICY_AT));
  afterEach(() => __setPolicyActivatedAtForTests('2099-01-01T00:00:00.000Z'));

  test('mixed_v1 — timeline complète sans palier fantôme après 90 j', () => {
    const max = mixedV1MaxTierCount();
    const sec89d = 89 * 86400;
    const n89 = nextStepInfo(sec89d, 'mixed_v1');
    expect(n89.allTiersReached ?? false).toBe(false);
    expect(n89.step).toBeLessThanOrEqual(max);
    const n365 = nextStepInfo(365 * 86400, 'mixed_v1');
    expect(n365.allTiersReached).toBe(true);
    expect(n365.remainingSec).toBe(0);
    const chips = compactTierTimeline(365 * 86400, 9, 'mixed_v1');
    expect(chips.every((c) => c.status === 'reached')).toBe(true);
    expect(chips[chips.length - 1]!.step).toBe(max);
    expect(allMixedV1TiersReached(365 * 86400)).toBe(true);
    expect(stepsReachedForPolicy(365 * 86400, 'mixed_v1')).toBe(max);
  });

  test('écran sim — durée réelle avant complétion', async () => {
    const t = await openNodeSqliteDb();
    await migrate(t.db);
    await profileRepo.upsertProfile(t.db, {
      id: 'sc',
      pseudo: 'T',
      classId: 'rodeur',
      tone: 'fantasy',
      dayStartHour: 4,
      timezone: TZ,
      createdAt: POLICY_AT,
      onboardingDone: true,
    });
    const end = new Date('2026-06-02T10:00:00.000Z');
    const start = new Date(end.getTime() - (SCREEN_SESSION_MIN_SEC + 30) * 1000);
    const ch = await startChallengeSession(t.db, 'no_screen', 20 * 60, { startedUtc: start.toISOString() });
    expect(ch.ok).toBe(true);
    if (!ch.ok) throw new Error('ch');
    const done = await completeScreenChallenge(t.db, ch.session.id, true, { endedUtc: end.toISOString() });
    expect(done.ok).toBe(true);
    if (!done.ok) throw new Error('done');
    expect((done.session.durationSec ?? 0) >= SCREEN_SESSION_MIN_SEC).toBe(true);
    expect(await rpgRepo.getGoldBalance(t.db)).toBe(SQLITE_SIM_NOMINALS.screen);
    t.close();
  });

  test('D_mono_screen 7j — or écran non nul', async () => {
    const t = await openNodeSqliteDb();
    await migrate(t.db);
    await profileRepo.upsertProfile(t.db, {
      id: 'sim-player',
      pseudo: 'Sim',
      classId: 'rodeur',
      tone: 'fantasy',
      dayStartHour: 4,
      timezone: TZ,
      createdAt: POLICY_AT,
      onboardingDone: true,
    });
    const res = await runSqliteProfileSim(t.db, 'D_mono_screen', '2026-06-01', 7, 2);
    expect(res.byCategory.screen).toBeGreaterThan(0);
    expect(res.rpg.totalXp).toBeGreaterThanOrEqual(0);
    t.close();
  });

  test('B_regular 30j — quêtes via ledger', async () => {
    const t = await openNodeSqliteDb();
    await migrate(t.db);
    await profileRepo.upsertProfile(t.db, {
      id: 'sim-player',
      pseudo: 'Sim',
      classId: 'rodeur',
      tone: 'fantasy',
      dayStartHour: 4,
      timezone: TZ,
      createdAt: POLICY_AT,
      onboardingDone: true,
    });
    const res = await runSqliteProfileSim(t.db, 'B_regular', '2026-01-01', 30, 11);
    expect(res.byCategory.quest_base + res.byCategory.quest_bonus).toBeGreaterThan(0);
    t.close();
  });

  test('divers — occurrenceIndex après annulation', async () => {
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
    const o = { timeZone: TZ, dayStartHour: 4, now: new Date('2026-06-01T10:00:00.000Z'), allowCatalog: true, explicitNew: true };
    const first = await confirmDiversActivity(t.db, 'read_pages', 'req-1', o);
    expect(first.ok).toBe(true);
    if (!first.ok) throw new Error('f');
    await cancelDiversCompletion(t.db, first.completion.id, o);
    const second = await confirmDiversActivity(t.db, 'read_pages', 'req-2', { ...o, explicitNew: true });
    expect(second.ok).toBe(true);
    if (!second.ok) throw new Error('s');
    const groups = await t.db.getAllAsync<{ evidence_group: string }>(
      `SELECT evidence_group FROM real_action_base_rewards ORDER BY created_at`,
    );
    const uniq = [...new Set(groups.map((g) => g.evidence_group))];
    expect(uniq).toContain('divers:2026-06-01:read_pages:2');
    expect(second.realAction?.baseGold).toBeGreaterThan(0);
    t.close();
  });

  test('porno — session continue vs redémarrage abuse', async () => {
    const t = await openNodeSqliteDb();
    await migrate(t.db);
    await profileRepo.upsertProfile(t.db, {
      id: 'pr',
      pseudo: 'T',
      classId: 'rodeur',
      tone: 'fantasy',
      dayStartHour: 4,
      timezone: TZ,
      createdAt: POLICY_AT,
      onboardingDone: true,
    });
    const start = new Date('2026-06-01T10:00:00.000Z');
    const long = await startPornMainSession(t.db, start);
    expect(long.ok).toBe(true);
    if (!long.ok) throw new Error('long');
    const endLong = new Date(start.getTime() + 4 * 3600 * 1000);
    await closePornMainVoluntary(t.db, { now: endLong });
    const cLong = await claimPornRewards(t.db, { confirmed: true, sessionId: long.session.id, now: endLong });
    expect(cLong.ok).toBe(true);

    const restart = await startPornMainSession(t.db, endLong);
    expect(restart.ok).toBe(true);
    if (!restart.ok) throw new Error('restart');
    const endShort = new Date(endLong.getTime() + 95 * 60 * 1000);
    await closePornMainVoluntary(t.db, { now: endShort });
    const cShort = await claimPornRewards(t.db, { confirmed: true, sessionId: restart.session.id, now: endShort });
    expect(cShort.ok).toBe(false);
    if (!cShort.ok) expect(cShort.code).toBe('nothing_to_claim');
    if (cLong.ok) expect((cLong.stepsValidated ?? 0)).toBeGreaterThan(0);
    t.close();
  });

  test('cap fini prod — borne absolue journalière', () => {
    let earned = SHARED_DAILY_GOLD_ABSOLUTE_MAX - 2;
    const b = strategyD_finiteAbsoluteMax(10, earned);
    earned += b;
    const d = strategyD_finiteAbsoluteMax(10, earned);
    expect(b).toBeGreaterThan(0);
    expect(earned + d).toBeLessThanOrEqual(SHARED_DAILY_GOLD_ABSOLUTE_MAX);
  });

  test('RPG snapshot — stratégie bâtiments sur 90j', async () => {
    const t = await openNodeSqliteDb();
    await migrate(t.db);
    await profileRepo.upsertProfile(t.db, {
      id: 'sim-player',
      pseudo: 'Sim',
      classId: 'rodeur',
      tone: 'fantasy',
      dayStartHour: 4,
      timezone: TZ,
      createdAt: POLICY_AT,
      onboardingDone: true,
    });
    const res = await runSqliteProfileSim(t.db, 'B_regular', '2026-01-01', 90, 3, { spendStrategy: 'S1_buildings' });
    expect(res.rpg.buildings.bastion ?? 0).toBeGreaterThan(0);
    expect(res.totalGold).toBeLessThanOrEqual(res.byCategory.sport + res.byCategory.divers + res.byCategory.proches + res.byCategory.quest_base + res.byCategory.quest_bonus + 200);
    t.close();
  });
});