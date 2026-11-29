jest.mock('expo-file-system/legacy', () => ({
  cacheDirectory: '/tmp/',
  documentDirectory: '/tmp/',
  EncodingType: { Base64: 'base64' },
  writeAsStringAsync: jest.fn(),
  readAsStringAsync: jest.fn(),
}));

import { migrate } from '../data/db/client';
import { tiersReached, tierThresholdSec } from '../domain/rules/alcoholMain';
import {
  claimAlcoholAbstinenceRewards,
  closeAlcoholAbstinenceVoluntary,
  getAlcoholAbstinenceDashboard,
  startAlcoholAbstinenceSession,
} from '../domain/services/alcoholAbstinenceService';
import { addConsumption } from '../domain/services/alcoholTrackerService';
import { closePornMainVoluntary, startPornMainSession } from '../domain/services/pornTrackerService';
import { claimVapeRewards, getVapeTrackerDashboard, startVapeMainSession } from '../domain/services/vapeTrackerService';
import { validateDrinkForm, type ValidatedDrink } from '../domain/rules/alcohol';
import { nodeSqliteAvailable, openNodeSqliteDb, type TestDb } from './helpers/nodeSqliteDb';

function drink(): ValidatedDrink {
  const v = validateDrinkForm({ type: 'beer', name: '', volumeMl: '250', abvPct: '5', quantity: '1' });
  if (!v.ok) throw new Error('drink');
  return v.value;
}

const suite = nodeSqliteAvailable() ? describe : describe.skip;
const H = 3600;

suite('V1-06K-C — abstinence alcool volontaire', () => {
  let t: TestDb;
  beforeEach(async () => {
    t = await openNodeSqliteDb();
  });
  afterEach(() => t.close());

  test('migration 27 crée les tables abstinence alcool', async () => {
    const row = await t.db.getFirstAsync<{ version: number }>(
      `SELECT version FROM schema_migrations WHERE version = 27`,
    );
    expect(row?.version).toBe(27);
    await t.db.runAsync(
      `INSERT INTO alcohol_abstinence_sessions (id, status, started_at, created_at, updated_at)
       VALUES ('aas_test', 'active', '2026-03-11T08:00:00.000Z', '2026-03-11T08:00:00.000Z', '2026-03-11T08:00:00.000Z')`,
    );
    await t.db.runAsync(
      `INSERT INTO alcohol_abstinence_claims (id, kind, session_id, step, requested_gold, granted_gold, ledger_key, claimed_at)
       VALUES ('aal1', 'step', 'aas_test', 1, 2, 2, 'alcohol:abstinence:aas_test:step:1', '2026-03-11T09:00:00.000Z')`,
    );
    const fk = await t.db.getFirstAsync<{ session_id: string }>(
      `SELECT session_id FROM alcohol_abstinence_claims WHERE id = 'aal1'`,
    );
    expect(fk?.session_id).toBe('aas_test');
  });

  test('paliers alcool : 6h, 12h, puis +24h/jour après 72h', () => {
    expect(tierThresholdSec(1)).toBe(6 * H);
    expect(tierThresholdSec(2)).toBe(12 * H);
    expect(tiersReached(6 * H + 1)).toBe(1);
    expect(tiersReached(72 * H + 24 * H)).toBe(6);
  });

  test('session start / close voluntary / claim', async () => {
    const start = new Date('2026-03-11T08:00:00.000Z');
    const end = new Date('2026-03-11T15:00:00.000Z');
    await startAlcoholAbstinenceSession(t.db, start);
    const closed = await closeAlcoholAbstinenceVoluntary(t.db, { now: end });
    expect(closed.ok).toBe(true);
    if (!closed.ok) return;
    const row = await t.db.getFirstAsync<{ end_reason: string }>(
      `SELECT end_reason FROM alcohol_abstinence_sessions WHERE id = ?`,
      closed.sessionId,
    );
    expect(row?.end_reason).toBe('voluntary');
    const claim = await claimAlcoholAbstinenceRewards(t.db, {
      confirmed: true,
      sessionId: closed.sessionId,
      now: end,
    });
    expect(claim.ok).toBe(true);
    if (claim.ok) expect(claim.stepsValidated).toBeGreaterThanOrEqual(1);
  });

  test('addConsumption clôture session active (drank)', async () => {
    await startAlcoholAbstinenceSession(t.db, new Date('2026-03-11T08:00:00.000Z'));
    const added = await addConsumption(
      t.db,
      { drink: drink(), consumedAt: new Date('2026-03-11T10:00:00.000Z') },
      { now: new Date('2026-03-11T10:00:00.000Z') },
    );
    expect(added.ok).toBe(true);
    const dash = await getAlcoholAbstinenceDashboard(t.db, new Date('2026-03-11T10:05:00.000Z'));
    expect(dash.active).toBeNull();
    const last = await t.db.getFirstAsync<{ end_reason: string }>(
      `SELECT end_reason FROM alcohol_abstinence_sessions WHERE status = 'closed' ORDER BY ended_at DESC LIMIT 1`,
    );
    expect(last?.end_reason).toBe('drank');
  });

  test('claimVapeRewards onlyStep ne valide qu\'un palier', async () => {
    const start = new Date('2026-03-11T08:00:00.000Z');
    await startVapeMainSession(t.db, start);
    const vapeDash = await getVapeTrackerDashboard(t.db, new Date('2026-03-11T09:30:00.000Z'));
    const sessionId = vapeDash.active?.id;
    expect(sessionId).toBeTruthy();
    const r = await claimVapeRewards(t.db, {
      confirmed: true,
      sessionId: sessionId!,
      now: new Date('2026-03-11T09:30:00.000Z'),
      onlyStep: 1,
    });
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.stepsValidated).toBe(1);
    const count = await t.db.getFirstAsync<{ n: number }>(
      `SELECT COUNT(*) AS n FROM vape_main_claims WHERE session_id = ? AND kind = 'step'`,
      sessionId!,
    );
    expect(Number(count?.n)).toBe(1);
  });

  test('closePornMainVoluntary', async () => {
    await startPornMainSession(t.db, new Date('2026-03-11T08:00:00.000Z'));
    const closed = await closePornMainVoluntary(t.db, { now: new Date('2026-03-11T08:45:00.000Z') });
    expect(closed.ok).toBe(true);
    const row = await t.db.getFirstAsync<{ end_reason: string }>(
      `SELECT end_reason FROM porn_main_sessions WHERE status = 'closed' ORDER BY ended_at DESC LIMIT 1`,
    );
    expect(row?.end_reason).toBe('voluntary');
  });

  test('migration 026 depuis v25 (smoke)', async () => {
    const u = await openNodeSqliteDb(':memory:', 25);
    try {
      await migrate(u.db, 27);
      const v = await u.db.getFirstAsync<{ version: number }>(
        `SELECT MAX(version) AS version FROM schema_migrations`,
      );
      expect(Number(v?.version)).toBeGreaterThanOrEqual(27);
    } finally {
      u.close();
    }
  });
});