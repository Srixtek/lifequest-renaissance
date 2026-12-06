import { migrate, LATEST_SCHEMA_VERSION } from '../data/db/client';
import { DIVERS_SLOT_POOL_IDS, DIVERS_LEGACY_ACTIVITY_IDS } from '../data/content/diversActivities';
import {
  confirmDiversActivity,
  DIVERS_MAX_CONFIRMATIONS_PER_DAY,
} from '../domain/services/diversTrackerService';
import { declareZeroDay, addConsumption } from '../domain/services/alcoholTrackerService';
import { validateDrinkForm } from '../domain/rules/alcohol';
import {
  getAlcoholPeriodDayCounts,
  getCategoryKpis,
  periodRange,
} from '../domain/services/bilanAnalyticsService';
import { pornLongRecordRailNodes } from '../domain/rules/pornLongRecord';
import { nodeSqliteAvailable, openNodeSqliteDb } from './helpers/nodeSqliteDb';

const suite = nodeSqliteAvailable() ? describe : describe.skip;

suite('V1-11D-R — Divers catalogue & custom_label', () => {
  test('slots — pas short_walk ni custom_other dans le pool', () => {
    expect(DIVERS_SLOT_POOL_IDS).not.toContain('short_walk');
    expect(DIVERS_SLOT_POOL_IDS).not.toContain('custom_other');
    expect(DIVERS_LEGACY_ACTIVITY_IDS).toContain('short_walk');
  });

  test('custom_other x2 libellés distincts même jour', async () => {
    const t = await openNodeSqliteDb();
    await migrate(t.db);
    const now = new Date('2026-05-02T09:00:00.000Z');
    const a = await confirmDiversActivity(t.db, 'custom_other', 'r-a1', {
      allowCatalog: true,
      customLabel: 'Tri',
      now,
    });
    expect(a.ok).toBe(true);
    const b = await confirmDiversActivity(t.db, 'custom_other', 'r-a2', {
      allowCatalog: true,
      customLabel: 'Appel admin',
      now,
    });
    expect(b.ok).toBe(true);
    if (b.ok && !b.duplicate) {
      expect(b.completion.customLabel).toBe('Appel admin');
    }
    t.close();
  });

  test('custom_other — idempotence clientRequestId', async () => {
    const t = await openNodeSqliteDb();
    await migrate(t.db);
    const opts = { allowCatalog: true, customLabel: 'Une fois', now: new Date('2026-05-03T10:00:00.000Z') };
    const first = await confirmDiversActivity(t.db, 'custom_other', 'idem-11d', opts);
    const second = await confirmDiversActivity(t.db, 'custom_other', 'idem-11d', opts);
    expect(first.ok && second.ok).toBe(true);
    if (first.ok && second.ok) {
      expect(second.duplicate).toBe(true);
      expect(second.completion.id).toBe(first.completion.id);
    }
    t.close();
  });

  test('custom_other — libellé vide refusé', async () => {
    const t = await openNodeSqliteDb();
    await migrate(t.db);
    const r = await confirmDiversActivity(t.db, 'custom_other', 'r-empty', {
      allowCatalog: true,
      customLabel: '   ',
    });
    expect(r.ok).toBe(false);
    t.close();
  });

  test('migration 035 — v34 puis upgrade, custom_label nullable', async () => {
    const file = `/tmp/lq-11d-r-mig-${Date.now()}.db`;
    const t = await openNodeSqliteDb(file, 34);
    const at = '2026-05-04T12:00:00.000Z';
    await t.db.runAsync(
      `INSERT INTO divers_completions (id, client_request_id, activity_id, confirmed_at, local_date, status, created_at, updated_at)
       VALUES ('dvc-mig', 'mig-c1', 'tidy_corner', ?, '2026-05-04', 'active', ?, ?)`,
      at,
      at,
      at,
    );
    await migrate(t.db);
    const row = await t.db.getFirstAsync<{ custom_label: string | null }>(
      `SELECT custom_label FROM divers_completions LIMIT 1`,
    );
    expect(row?.custom_label == null).toBe(true);
    const versions = (await t.db.getAllAsync<{ version: number }>(`SELECT version FROM schema_migrations`)).map(
      (r) => r.version,
    );
    expect(versions).toContain(35);
    expect(LATEST_SCHEMA_VERSION).toBeGreaterThanOrEqual(36);
    await migrate(t.db);
    t.close();
  });
});

suite('V1-11D-R — Alcool stats période', () => {
  test('7j : 3 zéro, 2 conso, 2 inconnu', async () => {
    const t = await openNodeSqliteDb();
    await migrate(t.db);
    const tz = 'Europe/Paris';
    const opts = { timeZone: tz, dayStartHour: 4, now: new Date('2026-06-15T12:00:00.000Z') };
    const days = ['2026-06-09', '2026-06-10', '2026-06-11', '2026-06-12', '2026-06-13'];
    await declareZeroDay(t.db, days[0]!, opts);
    await declareZeroDay(t.db, days[1]!, opts);
    await declareZeroDay(t.db, days[2]!, opts);
    const v = validateDrinkForm({ type: 'beer', name: '', volumeMl: '250', abvPct: '5', quantity: '1' });
    if (!v.ok) throw new Error('drink');
    await addConsumption(
      t.db,
      { drink: v.value, consumedAt: new Date('2026-06-14T18:00:00.000Z') },
      { ...opts, now: new Date('2026-06-14T18:00:00.000Z') },
    );
    await addConsumption(
      t.db,
      { drink: v.value, consumedAt: new Date('2026-06-15T18:00:00.000Z') },
      { ...opts, now: new Date('2026-06-15T18:00:00.000Z') },
    );
    const from = '2026-06-09';
    const to = '2026-06-15';
    const c = await getAlcoholPeriodDayCounts(t.db, from, to, opts);
    expect(c.zeroDeclaredDays).toBe(3);
    expect(c.consumptionDays).toBe(2);
    expect(c.unknownDays).toBe(2);
    const kpis = await getCategoryKpis(t.db, 'alcool', '7d', '2026-06-15', opts);
    expect(kpis.some((k) => k.label.includes('non renseignés') && k.value === '2')).toBe(true);
    t.close();
  });
});

suite('V1-11D-R — Porno timeline longue', () => {
  test('2j — prochain palier et état pending depuis claims', () => {
    const elapsed = 2 * 86400;
    const claimed = new Set<number>();
    const pending = new Set<number>([2880]);
    const nodes = pornLongRecordRailNodes(elapsed, claimed, pending);
    expect(nodes.some((n) => n.minutes === 2880 && n.state === 'reached_unconfirmed')).toBe(true);
    expect(nodes.find((n) => n.state === 'next')?.minutes).toBeGreaterThanOrEqual(1440);
  });

  test('7j — palier record récupéré', () => {
    const elapsed = 8 * 86400;
    const claimed = new Set<number>([10080]);
    const pending = new Set<number>();
    const nodes = pornLongRecordRailNodes(elapsed, claimed, pending);
    expect(nodes.some((n) => n.minutes === 10080 && n.state === 'claimed')).toBe(true);
  });
});