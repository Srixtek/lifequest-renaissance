jest.mock('expo-file-system/legacy', () => ({
  cacheDirectory: '/tmp/',
  documentDirectory: '/tmp/',
  EncodingType: { Base64: 'base64' },
  writeAsStringAsync: jest.fn(),
  readAsStringAsync: jest.fn(),
}));

import * as goalRepo from '../data/db/repositories/goalRepo';
import {
  addConsumption,
  declareZeroDay,
  revokeZeroDayDeclaration,
} from '../domain/services/alcoholTrackerService';
import { addCall, addContact } from '../domain/services/prochesTrackerService';
import { validateDrinkForm } from '../domain/rules/alcohol';
import {
  bilanPeriodAnchor,
  getCategoryKpis,
  getDayActions,
  getMonthDayVisuals,
  periodRange,
} from '../domain/services/bilanAnalyticsService';
import { nodeSqliteAvailable, openNodeSqliteDb, type TestDb } from './helpers/nodeSqliteDb';

const suite = nodeSqliteAvailable() ? describe : describe.skip;
const TZ = 'Europe/Paris';
const at = (iso: string) => new Date(iso);
const opts = (nowIso: string) => ({ timeZone: TZ, dayStartHour: 4, now: at(nowIso) });
const NOW = '2026-03-11T12:00:00.000Z';

async function seedProfile(t: TestDb) {
  await t.db.runAsync(
    `INSERT OR REPLACE INTO profiles (id, pseudo, class_id, tone, day_start_hour, timezone, created_at, onboarding_done)
     VALUES ('p1', 'Test', 'warrior', 'fantasy', 4, ?, '2026-01-01T00:00:00.000Z', 1)`,
    TZ,
  );
}

suite('V1-06H Bilan analytics (review fixes)', () => {
  let t: TestDb;
  beforeEach(async () => {
    t = await openNodeSqliteDb();
    await seedProfile(t);
  });
  afterEach(() => t.close());

  test('mois civil : ancre sur le mois affiché', () => {
    expect(bilanPeriodAnchor('month', 2026, 2, '2026-03-15')).toBe('2026-02-01');
    expect(bilanPeriodAnchor('30d', 2026, 2, '2026-03-15')).toBe('2026-03-15');
    const range = periodRange('month', bilanPeriodAnchor('month', 2026, 3, '2026-03-11'), '2026-03-11');
    expect(range[0]).toBe('2026-03-01');
    expect(range[range.length - 1]).toBe('2026-03-31');
  });

  test('jours sans alcool : zéro révoqué exclu des KPI et du détail jour', async () => {
    await declareZeroDay(t.db, '2026-03-10', opts(NOW));
    const drink = validateDrinkForm({ type: 'beer', name: '', volumeMl: '250', abvPct: '5', quantity: '1' });
    if (!drink.ok) throw new Error('drink');
    await addConsumption(
      t.db,
      { drink: drink.value, consumedAt: at('2026-03-10T18:00:00.000Z') },
      opts('2026-03-10T18:00:00.000Z'),
    );
    const kpisBefore = await getCategoryKpis(t.db, 'alcool', '7d', '2026-03-11', opts(NOW));
    const zeroLabel = kpisBefore.find((k) => k.label === 'Jours zéro déclarés');
    expect(zeroLabel?.value).toBe('0');

    let actions = await getDayActions(t.db, '2026-03-10', 'alcool', opts(NOW));
    expect(actions.some((a) => a.title === 'Jour sans alcool')).toBe(false);
    expect(actions.some((a) => a.detail.includes('g'))).toBe(true);

    const pur = kpisBefore.find((k) => k.label === 'Alcool pur (période)');
    expect(pur?.value).toMatch(/g$/);
    expect(pur?.value).not.toMatch(/mg/);
  });

  test('proches : KPI sur la période sélectionnée', async () => {
    const c = await addContact(t.db, { name: 'A' }, opts(NOW));
    if (!c.ok) throw new Error('contact');
    await addCall(t.db, { contactId: c.contact.id, calledAt: at('2026-03-01T10:00:00Z') }, opts(NOW));
    await addCall(t.db, { contactId: c.contact.id, calledAt: at('2026-03-05T10:00:00Z') }, opts(NOW));
    await addCall(t.db, { contactId: c.contact.id, calledAt: at('2026-02-20T10:00:00Z') }, opts(NOW));
    const kpis = await getCategoryKpis(t.db, 'proches', 'month', '2026-03-01', opts(NOW));
    const calls = kpis.find((k) => k.label === 'Appels');
    expect(calls?.value).toBe('2');
  });

  test('pause actuelle : pas rétroactive sur l\'historique calendrier', async () => {
    await t.db.execAsync(`
      INSERT INTO goal_definitions (id, title, kind, unit, weight, status, template_id, sensitive, follow_without_xp, created_at, category_id)
        VALUES ('g_sp', 'Sport', 'duration', 'min', 1, 'paused', 'sport_minutes', 0, 0, '2026-01-01T00:00:00.000Z', 'sport');
      INSERT INTO goal_versions (id, goal_id, version, tier, target_value, schedule_kind, weekly_target_count, notes, effective_from, effective_to)
        VALUES ('gv_g_sp', 'g_sp', 1, 'normal', 30, 'daily', NULL, NULL, '2026-01-01', NULL);
    `);
    await goalRepo.upsertTracking(t.db, {
      id: 'tr1',
      goalId: 'g_sp',
      localDate: '2026-03-05',
      status: 'success',
      value: 1,
      note: null,
      createdAt: NOW,
      updatedAt: NOW,
    });
    const visuals = await getMonthDayVisuals(t.db, 2026, 3, 'sport', { ...opts(NOW), now: at(NOW) });
    const past = visuals.find((d) => d.localDate === '2026-03-05');
    const today = visuals.find((d) => d.localDate === '2026-03-11');
    expect(past?.visual).toBe('success');
    expect(today?.visual).toBe('paused');
  });

  test('objectif : dates avant effective_from neutres au calendrier', async () => {
    await t.db.execAsync(`
      INSERT INTO goal_definitions (id, title, kind, unit, weight, status, template_id, sensitive, follow_without_xp, created_at, category_id)
        VALUES ('g_al', 'Alcool', 'limit', 'verres', 1, 'active', 'alcohol_limit', 0, 0, '2026-01-01T00:00:00.000Z', 'alcool');
      INSERT INTO goal_versions (id, goal_id, version, tier, target_value, schedule_kind, weekly_target_count, notes, effective_from, effective_to)
        VALUES ('gv_g_al', 'g_al', 1, 'normal', 2, 'daily', NULL, NULL, '2026-03-10', NULL);
    `);
    const visuals = await getMonthDayVisuals(t.db, 2026, 3, 'alcool', opts(NOW));
    const before = visuals.find((d) => d.localDate === '2026-03-05');
    const after = visuals.find((d) => d.localDate === '2026-03-10');
    expect(before?.visual).toBe('neutral');
    expect(after?.visual).toBe('unknown');
  });

  test('zéro explicite inchangé tant que non révoqué', async () => {
    await declareZeroDay(t.db, '2026-03-09', opts(NOW));
    const kpis = await getCategoryKpis(t.db, 'alcool', '7d', '2026-03-11', opts(NOW));
    expect(kpis.find((k) => k.label === 'Jours zéro déclarés')?.value).toBe('1');
    const actions = await getDayActions(t.db, '2026-03-09', 'alcool', opts(NOW));
    expect(actions.some((a) => a.title === 'Jour sans alcool')).toBe(true);
    await revokeZeroDayDeclaration(t.db, '2026-03-09', opts(NOW));
    const kpisAfter = await getCategoryKpis(t.db, 'alcool', '7d', '2026-03-11', opts(NOW));
    expect(kpisAfter.find((k) => k.label === 'Jours zéro déclarés')?.value).toBe('0');
  });
});