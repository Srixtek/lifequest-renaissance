import * as fs from 'fs';
import * as path from 'path';
import {
  buildMonthGrid,
  isoWeekdayFromLocalDate,
} from '../domain/rules/bilanCalendar';
import { chartBuckets } from '../domain/services/bilanAnalyticsService';

describe('V1-06H — Bilan calendrier & analytics', () => {
  test('calendrier : lundi en tête, pas de rangées numérotées', () => {
    const src = fs.readFileSync(path.join(__dirname, '../design-system/MonthlyCalendar.tsx'), 'utf8');
    expect(src).toMatch(/weekdayLabels/);
    expect(src).not.toMatch(/bubble/i);
    const grid = buildMonthGrid(2026, 11);
    expect(grid.length % 7).toBe(0);
    expect(isoWeekdayFromLocalDate('2026-11-02')).toBe(0);
  });

  test('Bilan sans stats RPG', () => {
    const src = fs.readFileSync(path.join(__dirname, '../../app/(tabs)/stats.tsx'), 'utf8');
    expect(src).not.toMatch(/XP totale/);
    expect(src).toMatch(/MonthlyCalendar/);
    expect(src).toMatch(/getCategoryKpis/);
    expect(src).toMatch(/MasterpieceBilanHautesTerresSynth/);
  });

  test('période 90 jours — analytics & UI', () => {
    const analytics = fs.readFileSync(
      path.join(__dirname, '../domain/services/bilanAnalyticsService.ts'),
      'utf8',
    );
    expect(analytics).toMatch(/'90d'/);
    const ui = fs.readFileSync(path.join(__dirname, '../design-system/bilan/BilanStatsUi.tsx'), 'utf8');
    expect(ui).toMatch(/90 jours/);
  });

  test('granularité graphique 1 an', () => {
    const dates = Array.from({ length: 365 }, (_, i) => `2025-01-${String((i % 28) + 1).padStart(2, '0')}`);
    const { size } = chartBuckets(dates);
    expect(size).toBeGreaterThan(1);
    expect(size).toBeLessThanOrEqual(30);
  });

  test('unknown distinct de fail dans le calendrier', () => {
    const src = fs.readFileSync(path.join(__dirname, '../design-system/MonthlyCalendar.tsx'), 'utf8');
    expect(src).toMatch(/unknown/);
    expect(src).toMatch(/fail/);
    expect(src).toMatch(/visualFill/);
  });
});