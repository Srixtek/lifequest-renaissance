import fs from 'fs';
import path from 'path';
import { DAILY_HABIT_NAV_CATEGORIES, PERSONNEL_HABIT_CATEGORY } from '../data/content/habitCategories';
import { getBilanPeriodOverviewKpis } from '../domain/services/bilanAdvancedService';
import { nodeSqliteAvailable, openNodeSqliteDb } from './helpers/nodeSqliteDb';

const ROOT = path.join(__dirname, '../..');

describe('V1-10I-A-R — LOT 1 navigation', () => {
  test('7 habitudes partagées incluent Pornographie, Personnel séparé', () => {
    expect(DAILY_HABIT_NAV_CATEGORIES.map((c) => c.label)).toEqual([
      'Vape',
      'Alcool',
      'Sport',
      'Proches',
      'Sans écran',
      'Pornographie',
      'Divers',
    ]);
    expect(DAILY_HABIT_NAV_CATEGORIES.map((c) => c.id)).not.toContain('personnel');
    expect(PERSONNEL_HABIT_CATEGORY.id).toBe('personnel');
    const goals = fs.readFileSync(path.join(ROOT, 'app/(tabs)/goals.tsx'), 'utf8');
    expect(goals).toMatch(/categoryId === 'porn'[\s\S]{0,120}<PornTracker/);
    expect(goals).toMatch(/wrapLifestyleTracker\([\s\S]*<PornTracker/);
    expect(goals).toMatch(/categoryId === 'personnel' \? <PersonnelCategoryIntro/);
    expect(goals).not.toMatch(/personnel[\s\S]{0,120}<PornTracker abstinenceMode/);
  });

  test('CategoryHeader titres 320/360 + alcool sans Repères santé', () => {
    const header = fs.readFileSync(path.join(ROOT, 'src/design-system/CategoryHeader.tsx'), 'utf8');
    expect(header).toMatch(/useWindowDimensions/);
    expect(header).toMatch(/width <= 320/);
    const alcohol = fs.readFileSync(path.join(ROOT, 'src/design-system/AlcoholTracker.tsx'), 'utf8');
    expect(alcohol).not.toMatch(/Repères santé/);
  });
});

describe('V1-10I-A-R — LOT 3 preview prod', () => {
  test('harness quotidien — composants prod, pas panneaux NOOP statiques', () => {
    const harness = fs.readFileSync(path.join(ROOT, 'src/qa/VisualQaHarness.tsx'), 'utf8');
    expect(harness).toMatch(/VisualQaProdPanels/);
    expect(harness).toMatch(/dailyProdMode/);
    expect(fs.readFileSync(path.join(ROOT, 'visual-vite/main.tsx'), 'utf8')).toMatch(/dailyProdMode/);
    const prod = fs.readFileSync(path.join(ROOT, 'src/qa/VisualQaProdPanels.tsx'), 'utf8');
    expect(prod).toMatch(/VapeTracker/);
    expect(prod).toMatch(/PornTracker/);
    expect(prod).toMatch(/AlcoholTracker/);
    expect(prod).toMatch(/SportTracker/);
  });
});

describe('V1-10I-A-R — LOT 4 Jest ESM', () => {
  test('v1-09gVisualQaCapture — mock expo-router présent', () => {
    const src = fs.readFileSync(path.join(ROOT, 'src/tests/v1-09gVisualQaCapture.test.tsx'), 'utf8');
    expect(src).toMatch(/jest\.mock\('expo-router'/);
  });
});

const dbSuite = nodeSqliteAvailable() ? describe : describe.skip;

dbSuite('V1-10I-A-R — LOT 2 bilan KPI doubles', () => {
  test('overview — KPI doubles sport (min + marche) valeurs exactes', async () => {
    const t = await openNodeSqliteDb();
    await t.db.runAsync(
      `INSERT INTO sport_sessions (id, activity_id, performed_at, local_date, duration_sec, distance_m, outcome, status, created_at, updated_at)
       VALUES ('iar-s1', 'walking', '2026-06-10T10:00:00.000Z', '2026-06-10', 1200, 2500, 'free', 'active', '2026-06-10T10:00:00.000Z', '2026-06-10T10:00:00.000Z')`,
    );
    const tiles = await getBilanPeriodOverviewKpis(t.db, 'month', '2026-06-10');
    const sport = tiles.find((x) => x.categoryId === 'sport');
    expect(sport?.value).toBe('20 min');
    expect(sport?.secondaryValue).toBe('2,5 km');
    const alcool = tiles.find((x) => x.categoryId === 'alcool');
    expect(alcool?.secondaryMetricLabel).toBe('Jours sans alcool');
    t.close();
  });

  test('overview — alcool 0,4 g + secondaire jours zéro', async () => {
    const t = await openNodeSqliteDb();
    await t.db.runAsync(
      `INSERT INTO alcohol_consumptions (id, drink_type, volume_ml_x10, abv_x10, quantity_x100, alcohol_mg, consumed_at, local_date, status, created_at, updated_at)
       VALUES ('iar-a1', 'beer', 2500, 50, 100, 400, '2026-06-11T10:00:00.000Z', '2026-06-11', 'active', '2026-06-11T10:00:00.000Z', '2026-06-11T10:00:00.000Z')`,
    );
    await t.db.runAsync(
      `INSERT INTO alcohol_zero_days (id, local_date, declared_at) VALUES ('iar-z1', '2026-06-09', '2026-06-09T20:00:00.000Z')`,
    );
    const opts = {
      timeZone: 'Europe/Paris',
      dayStartHour: 4,
      now: new Date('2026-06-11T12:00:00.000Z'),
    };
    const tiles = await getBilanPeriodOverviewKpis(t.db, 'month', '2026-06-11', opts);
    const alcool = tiles.find((x) => x.categoryId === 'alcool');
    expect(alcool?.value).toBe('0,4 g');
    expect(alcool?.secondaryValue).toBe('1');
    t.close();
  });
});

describe('V1-10I-A-R — BilanCharts viewBox', () => {
  test('largeur minimale 320 pour barres et courbes', () => {
    const src = fs.readFileSync(path.join(ROOT, 'src/design-system/BilanCharts.tsx'), 'utf8');
    expect(src).toMatch(/bilanChartViewWidth/);
    const geom = fs.readFileSync(path.join(ROOT, 'src/design-system/bilanChartGeometry.ts'), 'utf8');
    expect(geom).toMatch(/BILAN_CHART_MIN_VIEW_WIDTH = 320/);
  });
});