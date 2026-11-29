jest.mock('expo-file-system/legacy', () => ({
  cacheDirectory: '/tmp/',
  documentDirectory: '/tmp/',
  EncodingType: { Base64: 'base64' },
  writeAsStringAsync: jest.fn(),
  readAsStringAsync: jest.fn(),
}));

import {
  completeSportChallenge,
  getActiveChallenge,
  startChallengeSession,
} from '../domain/services/challengeService';
import { closeVapeMainVoluntary, getVapeTrackerDashboard, startVapeMainSession } from '../domain/services/vapeTrackerService';
import { nodeSqliteAvailable, openNodeSqliteDb, type TestDb } from './helpers/nodeSqliteDb';

const suite = nodeSqliteAvailable() ? describe : describe.skip;

suite('V1-06K-B — marche libre & terminer volontaire vape', () => {
  let t: TestDb;
  beforeEach(async () => {
    t = await openNodeSqliteDb();
  });
  afterEach(() => t.close());

  test('chrono marche enregistre la durée à la seconde', async () => {
    const start = await startChallengeSession(t.db, 'sport', null, {
      sportActivityId: 'walking',
      startedUtc: '2026-03-11T09:00:00.000Z',
    });
    expect(start.ok).toBe(true);
    if (!start.ok) throw new Error('start');
    const done = await completeSportChallenge(t.db, start.session.id, 0, {
      confirmedDurationSec: 45,
      endedUtc: '2026-03-11T09:00:45.000Z',
    });
    expect(done.ok).toBe(true);
    if (!done.ok) throw new Error('done');
    expect(done.session.userConfirmedDurationSec).toBe(45);
    const row = await t.db.getFirstAsync<{ duration_sec: number }>(
      `SELECT duration_sec FROM sport_sessions WHERE source_challenge_id = ?`,
      start.session.id,
    );
    expect(Number(row?.duration_sec)).toBe(45);
    const active = await getActiveChallenge(t.db, 'sport');
    expect(active).toBeNull();
  });

  test('closeVapeMainVoluntary ne marque pas end_reason vaped', async () => {
    await startVapeMainSession(t.db, new Date('2026-03-11T08:00:00.000Z'));
    const closed = await closeVapeMainVoluntary(t.db, { now: new Date('2026-03-11T08:30:00.000Z') });
    expect(closed.ok).toBe(true);
  const row = await t.db.getFirstAsync<{ end_reason: string }>(
      `SELECT end_reason FROM vape_main_sessions WHERE status = 'closed' ORDER BY ended_at DESC LIMIT 1`,
    );
    expect(row?.end_reason).toBe('voluntary');
    const dash = await getVapeTrackerDashboard(t.db);
    expect(dash.active).toBeNull();
    expect(dash.claims.length).toBeGreaterThanOrEqual(0);
  });
});