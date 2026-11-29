import { addConsumption, declareZeroDay } from '../domain/services/alcoholTrackerService';
import {
  getAlcoholAbstinenceDashboard,
  startAlcoholAbstinenceSession,
} from '../domain/services/alcoholAbstinenceService';
import { validateDrinkForm } from '../domain/rules/alcohol';
import * as rpgRepo from '../data/db/repositories/rpgRepo';
import { nodeSqliteAvailable, openNodeSqliteDb, type TestDb } from './helpers/nodeSqliteDb';

const suite = nodeSqliteAvailable() ? describe : describe.skip;
const TZ = 'Europe/Paris';
const at = (iso: string) => new Date(iso);
const o = (iso: string) => ({ timeZone: TZ, dayStartHour: 4, now: at(iso) });
const NOW = '2026-03-14T20:00:00.000Z';

function beer() {
  const v = validateDrinkForm({ type: 'beer', name: '', volumeMl: '250', abvPct: '5', quantity: '1' });
  if (!v.ok) throw new Error('beer');
  return v.value;
}

suite('Preview.15 — alcool chrono sur consumedAt', () => {
  let t: TestDb;

  beforeEach(async () => {
    t = await openNodeSqliteDb();
  });
  afterEach(() => t.close());

  test('consommation rétro clôt chrono à consumedAt, pas now', async () => {
    await startAlcoholAbstinenceSession(t.db, at('2026-03-10T08:00:00.000Z'));
    await addConsumption(
      t.db,
      { drink: beer(), consumedAt: at('2026-03-14T12:00:00.000Z') },
      o(NOW),
    );
    const dash = await getAlcoholAbstinenceDashboard(t.db, at(NOW));
    expect(dash.active).toBeNull();
    const closed = dash.lastClosed;
    expect(closed?.endReason).toBe('drank');
    expect(closed?.endedAt).toBe('2026-03-14T12:00:00.000Z');
    expect(closed!.durationSec).toBe(Math.floor((Date.parse('2026-03-14T12:00:00.000Z') - Date.parse('2026-03-10T08:00:00.000Z')) / 1000));
  });

  test('boire ne crédite pas d\'or', async () => {
    const before = await rpgRepo.getGoldBalance(t.db);
    await addConsumption(t.db, { drink: beer(), consumedAt: at(NOW) }, o(NOW));
    expect(await rpgRepo.getGoldBalance(t.db)).toBe(before);
  });

  test('jour zéro explicite sans chrono actif (pas double)', async () => {
    const z = await declareZeroDay(t.db, '2026-03-10', o(NOW));
    expect(z.ok).toBe(true);
    const dash = await getAlcoholAbstinenceDashboard(t.db, at(NOW));
    expect(dash.active).toBeNull();
  });
});