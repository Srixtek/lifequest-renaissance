import { bucketLabel, chartBuckets, bilanChartUnitLabel } from '../domain/rules/bilanChartUnits';
import { evolutionSeriesUnit } from '../domain/services/bilanAdvancedService';
import type { ChartBucket } from '../domain/services/bilanAnalyticsService';

describe('bilanChartUnits', () => {
  test('granularité 7 / 30 / 365 j', () => {
    const d7 = Array.from({ length: 7 }, (_, i) => `2026-03-${String(i + 1).padStart(2, '0')}`);
    expect(chartBuckets(d7).size).toBe(1);
    const d30 = Array.from({ length: 30 }, (_, i) => `2026-03-${String((i % 28) + 1).padStart(2, '0')}`);
    expect(chartBuckets(d30).size).toBe(7);
    const d365 = Array.from({ length: 365 }, (_, i) => `2025-${String(Math.floor(i / 28) + 1).padStart(2, '0')}-${String((i % 28) + 1).padStart(2, '0')}`);
    expect(chartBuckets(d365).size).toBe(30);
  });

  test('libellés de bucket', () => {
    expect(bucketLabel(['2026-03-01'])).toBe('03-01');
    expect(bucketLabel(['2026-03-01', '2026-03-07'])).toBe('03-01→03-07');
  });

  test('libellés unités FR', () => {
    expect(bilanChartUnitLabel('km')).toMatch(/km/);
    expect(bilanChartUnitLabel('g')).toMatch(/alcool/);
  });

  test('evolutionSeriesUnit déduit km vs min', () => {
    const km: ChartBucket[] = [{ label: 'a', startDate: 'x', endDate: 'y', value: 1.2, unit: 'km' }];
    expect(evolutionSeriesUnit(km, 'sport_walk_km')).toBe('km');
    const empty: ChartBucket[] = [{ label: 'a', startDate: 'x', endDate: 'y', value: null, unit: 'min' }];
    expect(evolutionSeriesUnit(empty, 'sport_minutes')).toBe('min');
  });
});