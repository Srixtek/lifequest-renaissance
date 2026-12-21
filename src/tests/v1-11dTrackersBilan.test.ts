import { migrate } from '../data/db/client';
import { validateDrinkForm, type ValidatedDrink } from '../domain/rules/alcohol';
import {
  addConsumption,
  declareZeroDay,
  listDayEntries,
} from '../domain/services/alcoholTrackerService';
import { formatDuration } from '../domain/rules/pornMain';
import { confirmDiversActivity } from '../domain/services/diversTrackerService';
import { loadTrackerDayDetail } from '../domain/services/trackerDayDetailService';
import { getCategoryKpis } from '../domain/services/bilanAnalyticsService';
import { loadBilanHautesTerresSynth } from '../domain/services/bilanHautesTerresSynthService';
import { getEvolutionSeries, getBilanPeriodOverviewKpis } from '../domain/services/bilanAdvancedService';
import { nodeSqliteAvailable, openNodeSqliteDb } from './helpers/nodeSqliteDb';
import * as rpgRepo from '../data/db/repositories/rpgRepo';

const suite = nodeSqliteAvailable() ? describe : describe.skip;

suite('V1-11D — trackers & bilan (services)', () => {
  test('alcool — absence ≠ zéro ; zéro explicite distinct', async () => {
    const t = await openNodeSqliteDb();
    await migrate(t.db);
    const day = '2026-04-10';
    const other = '2026-04-11';
    await declareZeroDay(t.db, other, { now: new Date('2026-04-11T12:00:00.000Z') });
    const empty = await loadTrackerDayDetail('alcohol', day, { db: t.db });
    expect(empty.lines.length).toBe(0);
    expect(empty.emptyLabel).toMatch(/Aucune donnée/);
    const zero = await loadTrackerDayDetail('alcohol', other, { db: t.db });
    expect(zero.lines.some((l) => l.primary.includes('sans alcool déclarée'))).toBe(true);
    t.close();
  });

  test('alcool — consommation listée au jour logique', async () => {
    const t = await openNodeSqliteDb();
    await migrate(t.db);
    const v = validateDrinkForm({ type: 'beer', name: 'Blonde', volumeMl: '250', abvPct: '5', quantity: '1' });
    if (!v.ok) throw new Error('drink');
    const consumedAt = new Date('2026-04-12T20:00:00.000Z');
    await addConsumption(
      t.db,
      { drink: v.value as ValidatedDrink, consumedAt },
      { now: consumedAt, timeZone: 'Europe/Paris', dayStartHour: 4 },
    );
    const entries = await listDayEntries(t.db, '2026-04-12');
    expect(entries.filter((e) => e.status === 'active').length).toBe(1);
    const detail = await loadTrackerDayDetail('alcohol', '2026-04-12', { db: t.db });
    expect(detail.lines.some((l) => l.primary.includes('Blonde'))).toBe(true);
    t.close();
  });

  test('porno — formatDuration long : jours + h, pas centaines d’heures', () => {
    const sec = 30 * 86400 + 5 * 3600;
    expect(formatDuration(sec)).toBe('30 j 5 h');
    expect(formatDuration(sec)).not.toMatch(/720/);
  });

  test('divers — autre activité avec libellé persistant', async () => {
    const t = await openNodeSqliteDb();
    await migrate(t.db);
    const r = await confirmDiversActivity(t.db, 'custom_other', '11d-divers-1', {
      allowCatalog: true,
      customLabel: 'Réparer vélo',
      now: new Date('2026-05-01T10:00:00.000Z'),
    });
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.completion.customLabel).toBe('Réparer vélo');
    const detail = await loadTrackerDayDetail('divers', '2026-05-01', { db: t.db });
    expect(detail.lines.some((l) => l.primary.includes('Réparer vélo'))).toBe(true);
    t.close();
  });

  test('bilan — KPI catégorie alcool sur 30j', async () => {
    const t = await openNodeSqliteDb();
    await migrate(t.db);
    await rpgRepo.creditGold(t.db, 1, 'seed', '11d-bilan', '2026-01-01T00:00:00.000Z');
    const anchor = '2026-06-15';
    const kpis = await getCategoryKpis(t.db, 'alcool', '30d', anchor);
    expect(Array.isArray(kpis)).toBe(true);
    const overview = await getBilanPeriodOverviewKpis(t.db, '30d', anchor);
    expect(overview.some((o) => o.categoryId === 'alcool')).toBe(true);
    const series = await getEvolutionSeries(t.db, 'alcool_grams', '30d', anchor);
    expect(series.length).toBeGreaterThan(0);
    t.close();
  });

  test('bilan Hautes Terres — synthèse 90j', async () => {
    const t = await openNodeSqliteDb();
    await migrate(t.db);
    const anchor = '2026-06-15';
    const synth = await loadBilanHautesTerresSynth(t.db, '90d', anchor);
    expect(synth.activeDays).toBeGreaterThanOrEqual(0);
    expect(synth.histogram.length).toBeGreaterThan(0);
    expect(synth.regularity.length).toBe(7);
    t.close();
  });
});