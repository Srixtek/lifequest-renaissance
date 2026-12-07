import { migrate, LATEST_SCHEMA_VERSION } from '../data/db/client';
import * as rpgRepo from '../data/db/repositories/rpgRepo';
import { PORN_MIXED_TIER_SEC, stepsReachedForPolicy } from '../domain/rules/pornMain';
import { declareZeroDay } from '../domain/services/alcoholTrackerService';
import { startPornMainSession, claimPornRewards } from '../domain/services/pornTrackerService';
import { __setPolicyActivatedAtForTests } from '../domain/services/realActionPolicyActivation';
import { runSqliteProfileSim, SQLITE_SIM_NOMINALS } from '../simulation/economySim/sqliteProfileSim';
import { nodeSqliteAvailable, openNodeSqliteDb } from './helpers/nodeSqliteDb';
import * as profileRepo from '../data/db/repositories/profileRepo';

const suite = nodeSqliteAvailable() ? describe : describe.skip;
const TZ = 'Europe/Paris';
const POLICY_AT = '2026-01-01T00:00:00.000Z';

suite('V1-11E-R — simulateur & paliers porno', () => {
  beforeEach(() => __setPolicyActivatedAtForTests(POLICY_AT));
  afterEach(() => __setPolicyActivatedAtForTests('2099-01-01T00:00:00.000Z'));

  test('schéma 36 — tier_policy porn', async () => {
    expect(LATEST_SCHEMA_VERSION).toBeGreaterThanOrEqual(36);
    const t = await openNodeSqliteDb();
    await migrate(t.db);
    const cols = await t.db.getAllAsync<{ name: string }>(`PRAGMA table_info(porn_main_sessions)`);
    expect(cols.some((c) => c.name === 'tier_policy')).toBe(true);
    t.close();
  });

  test('porno mixed_v1 — 95 min = 3 paliers (30/60/90)', () => {
    expect(stepsReachedForPolicy(95 * 60, 'mixed_v1')).toBe(3);
    expect(PORN_MIXED_TIER_SEC.length).toBeGreaterThan(10);
    expect(stepsReachedForPolicy(5 * 86400, 'mixed_v1')).toBeLessThan(5 * 48);
  });

  test('nouvelle session — politique mixed par défaut', async () => {
    const t = await openNodeSqliteDb();
    await migrate(t.db);
    await profileRepo.upsertProfile(t.db, {
      id: 'p',
      pseudo: 'T',
      classId: 'rodeur',
      tone: 'fantasy',
      dayStartHour: 4,
      timezone: TZ,
      createdAt: POLICY_AT,
      onboardingDone: true,
    });
    const s = await startPornMainSession(t.db, new Date('2026-06-01T10:00:00.000Z'));
    expect(s.ok).toBe(true);
    if (s.ok) expect(s.session.tierPolicy).toBe('mixed_v1');
    t.close();
  });

  test('D_mono_alcohol_zero 7j — 6 or/jour déclaré lendemain', async () => {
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
    const res = await runSqliteProfileSim(t.db, 'D_mono_alcohol_zero', '2026-06-01', 7, 1);
    expect(res.totalGold).toBe(7 * SQLITE_SIM_NOMINALS.alcohol_zero);
    expect(res.byCategory.alcohol).toBe(res.totalGold);
    t.close();
  });

  test('declareZeroDay même jour civil — pas de récompense immédiate', async () => {
    const t = await openNodeSqliteDb();
    await migrate(t.db);
    await profileRepo.upsertProfile(t.db, {
      id: 'pz',
      pseudo: 'T',
      classId: 'rodeur',
      tone: 'fantasy',
      dayStartHour: 4,
      timezone: TZ,
      createdAt: POLICY_AT,
      onboardingDone: true,
    });
    const now = new Date('2026-06-02T15:00:00.000Z');
    const r = await declareZeroDay(t.db, '2026-06-02', { now, timeZone: TZ, dayStartHour: 4 });
    expect(r.ok).toBe(true);
    expect(await rpgRepo.getGoldBalance(t.db)).toBe(0);
    const next = await declareZeroDay(t.db, '2026-06-02', {
      now: new Date('2026-06-03T08:00:00.000Z'),
      timeZone: TZ,
      dayStartHour: 4,
    });
    expect(next.ok).toBe(true);
    if (next.ok && !next.alreadyDeclared) {
      expect(next.realAction?.baseGold ?? 0).toBe(SQLITE_SIM_NOMINALS.alcohol_zero);
    }
    t.close();
  });

  test('porno mixed — claim 95 min = 3 paliers + record 60', async () => {
    const t = await openNodeSqliteDb();
    await migrate(t.db);
    await profileRepo.upsertProfile(t.db, {
      id: 'p2',
      pseudo: 'T',
      classId: 'rodeur',
      tone: 'fantasy',
      dayStartHour: 4,
      timezone: TZ,
      createdAt: POLICY_AT,
      onboardingDone: true,
    });
    const start = new Date('2026-06-10T10:00:00.000Z');
    const mixed = await startPornMainSession(t.db, start);
    expect(mixed.ok).toBe(true);
    if (!mixed.ok) throw new Error('mix');
    const sec = 95 * 60;
    const claimAt = new Date(start.getTime() + sec * 1000);
    const c = await claimPornRewards(t.db, { confirmed: true, sessionId: mixed.session.id, now: claimAt });
    expect(c.ok).toBe(true);
    if (c.ok) {
      expect(c.stepsValidated).toBe(3);
      expect(c.recordBonuses.some((r) => r.minutes === 60)).toBe(true);
    }
    t.close();
  });
});