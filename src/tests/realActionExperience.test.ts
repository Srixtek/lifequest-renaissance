import { __setPolicyActivatedAtForTests } from '../domain/services/realActionPolicyActivation';
import { SHARED_DAILY_GOLD_CAP } from '../domain/services/goldDailyCap';
import {
  cancelDiversCompletion,
  confirmDiversActivity,
  getDiversDashboard,
} from '../domain/services/diversTrackerService';
import {
  closeChallengeSession,
  completeScreenChallenge,
  completeSportChallenge,
  startChallengeSession,
} from '../domain/services/challengeService';
import { declareZeroDay } from '../domain/services/alcoholTrackerService';
import { hasBaseReward } from '../domain/services/realActionRewardService';
import { exportBackupPayload, importBackupPayload } from '../domain/services/backupService';
import { nodeSqliteAvailable, openNodeSqliteDb, type TestDb } from './helpers/nodeSqliteDb';

const suite = nodeSqliteAvailable() ? describe : describe.skip;
const TZ = 'Europe/Paris';
const POLICY = '2026-03-01T00:00:00.000Z';
const o = (iso: string) => ({ timeZone: TZ, dayStartHour: 4, now: new Date(iso) });

suite('V1-06I-B — expérience actions réelles', () => {
  let t: TestDb;
  beforeEach(async () => {
    __setPolicyActivatedAtForTests(POLICY);
    t = await openNodeSqliteDb();
  });
  afterEach(() => {
    t.close();
    __setPolicyActivatedAtForTests('2099-01-01T00:00:00.000Z');
  });

  const gold = async () =>
    Number(
      (await t.db.getFirstAsync<{ s: number }>(`SELECT COALESCE(SUM(amount),0) AS s FROM wallet_ledger WHERE resource='gold'`))
        ?.s ?? 0,
    );

  test('chrono marche sans quête : séance + récompense unique', async () => {
    const start = await startChallengeSession(t.db, 'sport', 600, {
      sportActivityId: 'walking',
      startedUtc: '2026-03-11T09:00:00.000Z',
    });
    expect(start.ok).toBe(true);
    if (!start.ok) return;
    const done = await completeSportChallenge(t.db, start.session.id, 12, { endedUtc: '2026-03-11T09:12:00.000Z' });
    if (!done.ok) throw new Error('complete');
    expect(done.journal?.ok).toBe(true);
    if (!done.journal?.ok) throw new Error('journal');
    const sessionId = done.journal.session.id;
    expect(sessionId).toBeTruthy();
    expect(await hasBaseReward(t.db, `sport_session:${sessionId}`)).toBe(true);
    const dup = await completeSportChallenge(t.db, start.session.id, 12);
    expect(dup.ok).toBe(false);
  });

  test('chrono marche annulé : pas de récompense', async () => {
    const start = await startChallengeSession(t.db, 'sport', 600, { sportActivityId: 'walking' });
    if (!start.ok) throw new Error('start');
    const stopped = await closeChallengeSession(t.db, start.session.id, 'interrupted', { requireSportConfirm: false });
    expect(stopped.ok).toBe(true);
    const rows = await t.db.getAllAsync(`SELECT id FROM sport_sessions WHERE source_challenge_id = ?`, start.session.id);
    expect(rows.length).toBe(0);
    expect(await gold()).toBe(0);
  });

  test('sans écran respecté : récompense base idempotente', async () => {
    const start = await startChallengeSession(t.db, 'no_screen', 600);
    if (!start.ok) throw new Error('start');
    const ended = '2026-03-11T09:20:00.000Z';
    await t.db.runAsync(`UPDATE challenge_sessions SET started_utc = ? WHERE id = ?`, '2026-03-11T09:00:00.000Z', start.session.id);
    const done = await completeScreenChallenge(t.db, start.session.id, true);
    expect(done.ok).toBe(true);
    expect(await hasBaseReward(t.db, `screen_challenge:${start.session.id}`)).toBe(true);
    expect(await gold()).toBeGreaterThan(0);
  });

  test('divers : autre activité hors suggestions + remplacement de slot', async () => {
    const dash = await getDiversDashboard(t.db, o('2026-03-11T08:00:00.000Z'));
    const slot0 = dash.suggestions[0]!.activityId;
    const other = dash.suggestions.find((s) => s.activityId !== slot0)?.activityId ?? 'dishes';
    const r = await confirmDiversActivity(t.db, other, 'free-1', { ...o('2026-03-11T09:00:00.000Z'), allowCatalog: true, rotateSlot: 0 });
    expect(r.ok).toBe(true);
    const after = await getDiversDashboard(t.db, o('2026-03-11T09:01:00.000Z'));
    expect(after.suggestions[0]!.activityId).not.toBe(slot0);
    await cancelDiversCompletion(t.db, r.ok ? r.completion.id : '', o('2026-03-11T09:05:00.000Z'));
    const again = await confirmDiversActivity(t.db, other, 'free-2', o('2026-03-11T09:06:00.000Z'));
    expect(again.ok).toBe(true);
  });

  test('alcool : zéro jour passé crédité, jour courant différé', async () => {
    const past = await declareZeroDay(t.db, '2026-03-10', o('2026-03-11T12:00:00.000Z'));
    expect(past).toMatchObject({ ok: true });
    expect(await hasBaseReward(t.db, 'alcohol_zero:2026-03-10')).toBe(true);
    const today = await declareZeroDay(t.db, '2026-03-11', o('2026-03-11T12:00:00.000Z'));
    expect(today).toMatchObject({ ok: true });
    expect(await hasBaseReward(t.db, 'alcohol_zero:2026-03-11')).toBe(false);
  });

  test('export / restore : ledger real-action conservé', async () => {
    const start = await startChallengeSession(t.db, 'no_screen', 600);
    if (!start.ok) throw new Error('start');
    await t.db.runAsync(`UPDATE challenge_sessions SET started_utc = ? WHERE id = ?`, '2026-03-11T09:00:00.000Z', start.session.id);
    await completeScreenChallenge(t.db, start.session.id, true);
    const before = await gold();
    const exported = await exportBackupPayload(t.db);
    const target = await openNodeSqliteDb();
    try {
      await importBackupPayload(target.db, exported.manifest, exported.data);
      const after = Number(
        (await target.db.getFirstAsync<{ s: number }>(`SELECT COALESCE(SUM(amount),0) AS s FROM wallet_ledger WHERE resource='gold'`))
          ?.s ?? 0,
      );
      expect(after).toBe(before);
    } finally {
      target.close();
    }
  });
});