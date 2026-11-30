import { addConsumption, declareZeroDay } from '../domain/services/alcoholTrackerService';
import {
  claimAlcoholAbstinenceRewards,
  closeAlcoholAbstinenceVoluntary,
  getAlcoholAbstinenceDashboard,
  startAlcoholAbstinenceSession,
} from '../domain/services/alcoholAbstinenceService';
import { validateDrinkForm } from '../domain/rules/alcohol';
import * as rpgRepo from '../data/db/repositories/rpgRepo';
import { nodeSqliteAvailable, openNodeSqliteDb, type TestDb } from './helpers/nodeSqliteDb';

const suite = nodeSqliteAvailable() ? describe : describe.skip;
const at = (iso: string) => new Date(iso);
const o = (iso: string) => ({ timeZone: 'Europe/Paris', dayStartHour: 4, now: at(iso) });

function beer() {
  const v = validateDrinkForm({ type: 'beer', name: '', volumeMl: '250', abvPct: '5', quantity: '1' });
  if (!v.ok) throw new Error('beer');
  return v.value;
}

suite('Preview.16 — abstinence alcool', () => {
  let t: TestDb;
  beforeEach(async () => {
    t = await openNodeSqliteDb();
  });
  afterEach(() => t.close());

  test('clôture rétro consommation — paliers sur duration_sec figée', async () => {
    await startAlcoholAbstinenceSession(t.db, at('2026-03-10T08:00:00.000Z'));
    await addConsumption(
      t.db,
      { drink: beer(), consumedAt: at('2026-03-14T12:00:00.000Z') },
      o('2026-03-14T20:00:00.000Z'),
    );
    const closed = await t.db.getFirstAsync<{ id: string; duration_sec: number }>(
      `SELECT id, duration_sec FROM alcohol_abstinence_sessions WHERE status = 'closed' ORDER BY ended_at DESC LIMIT 1`,
    );
    expect(Number(closed?.duration_sec ?? 0)).toBeGreaterThanOrEqual(6 * 3600);
    const claim = await claimAlcoholAbstinenceRewards(t.db, {
      confirmed: true,
      sessionId: closed!.id,
      now: at('2026-03-14T20:00:00.000Z'),
    });
    expect(claim.ok).toBe(true);
    if (!claim.ok) return;
    expect(claim.stepsValidated).toBeGreaterThanOrEqual(1);
  });

  test('jour zéro rétro — pas d\'or si palier abstinence déjà payé ce jour', async () => {
    await startAlcoholAbstinenceSession(t.db, at('2026-03-09T08:00:00.000Z'));
    const closed = await closeAlcoholAbstinenceVoluntary(t.db, { now: at('2026-03-10T09:00:00.000Z') });
    expect(closed.ok).toBe(true);
    if (!closed.ok) return;
    await claimAlcoholAbstinenceRewards(t.db, {
      confirmed: true,
      sessionId: closed.sessionId,
      now: at('2026-03-10T09:00:00.000Z'),
    });
    const before = await rpgRepo.getGoldBalance(t.db);
    const z = await declareZeroDay(t.db, '2026-03-10', o('2026-03-11T10:00:00.000Z'));
    expect(z.ok).toBe(true);
    expect(await rpgRepo.getGoldBalance(t.db)).toBe(before);
    const row = await t.db.getFirstAsync(`SELECT id FROM real_action_base_rewards WHERE evidence_key = 'alcohol_zero:2026-03-10'`);
    expect(row).toBeFalsy();
  });

  test('jour zéro explicite sans chrono actif (pas double)', async () => {
    const z = await declareZeroDay(t.db, '2026-03-10', o('2026-03-14T20:00:00.000Z'));
    expect(z.ok).toBe(true);
    const dash = await getAlcoholAbstinenceDashboard(t.db, at('2026-03-14T20:00:00.000Z'));
    expect(dash.active).toBeNull();
  });
});