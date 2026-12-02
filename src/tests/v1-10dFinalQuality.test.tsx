import React from 'react';
import { render, screen } from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { ThemeProvider } from '../design-system/ThemeProvider';
import { HeroSkillTreeGrid } from '../design-system/hero/HeroSkillTreeGrid';
import { buildSkillBoard } from '../domain/services/heroSkillService';
import { getBilanSevenCategoryActivity } from '../domain/services/bilanAdvancedService';
import { getPornDayActions } from '../domain/services/bilanAnalyticsService';
import { HABIT_CATEGORIES } from '../data/content/habitCategories';
import { nodeSqliteAvailable, openNodeSqliteDb } from './helpers/nodeSqliteDb';
import { CategoryHeader } from '../design-system/CategoryHeader';
import * as fs from 'fs';
import * as path from 'path';

const wrap = (node: React.ReactElement) => (
  <SafeAreaProvider
    initialMetrics={{
      frame: { x: 0, y: 0, width: 393, height: 852 },
      insets: { top: 0, left: 0, right: 0, bottom: 0 },
    }}
  >
    <ThemeProvider>{node}</ThemeProvider>
  </SafeAreaProvider>
);

const mockBoard = buildSkillBoard('rodeur', 3, []);

describe('V1-10D — headers royaume', () => {
  test('onglets principaux — header natif masqué', () => {
    const src = fs.readFileSync(path.join(__dirname, '../../app/(tabs)/_layout.tsx'), 'utf8');
    expect(src).toMatch(/name="goals"[\s\S]*headerShown:\s*false/);
    expect(src).toMatch(/name="stats"[\s\S]*headerShown:\s*false/);
  });

  test('kingdom combat/campaign — header stack masqué', () => {
    const src = fs.readFileSync(path.join(__dirname, '../../app/_layout.tsx'), 'utf8');
    expect(src).toMatch(/kingdom\/combat.*headerShown:\s*false/);
    expect(src).toMatch(/kingdom\/arena.*headerShown:\s*false/);
  });

  test('bastion — bâtiment indépendant', () => {
    const bastion = fs.readFileSync(path.join(__dirname, '../../app/kingdom/bastion.tsx'), 'utf8');
    expect(bastion).not.toMatch(/buildings\.map/);
    expect(bastion).toMatch(/id === 'bastion'/);
  });
});

describe('V1-10D — skill tree affordances', () => {
  test('nœud verrouillé — cadenas sans opacité globale', async () => {
    const locked = mockBoard.nodes.filter((n) => n.state === 'locked');
    expect(locked.length).toBeGreaterThan(0);
    await render(wrap(<HeroSkillTreeGrid board={mockBoard} onSelect={() => undefined} />));
    expect(screen.getAllByLabelText('Compétence verrouillée').length).toBeGreaterThanOrEqual(1);
    const gridSrc = fs.readFileSync(path.join(__dirname, '../design-system/hero/HeroSkillTreeGrid.tsx'), 'utf8');
    expect(gridSrc).not.toMatch(/locked:.*opacity:\s*0\.5/);
    expect(gridSrc).not.toMatch(/react-native-svg/);
  });
});

describe('V1-10D — habitudes icônes', () => {
  test('CategoryHeader — icône Lucide catégorie', async () => {
    await render(
      wrap(<CategoryHeader title="Vape" categoryId="vape" onBack={() => undefined} onSettings={() => undefined} />),
    );
    expect(screen.getByLabelText('Vape')).toBeTruthy();
    expect(screen.getByText('Vape')).toBeTruthy();
  });
});

const dbSuite = nodeSqliteAvailable() ? describe : describe.skip;

dbSuite('V1-10D — bilan métriques 7 catégories', () => {
  test('getBilanSevenCategoryActivity retourne 7+1 ids stables', async () => {
    const t = await openNodeSqliteDb();
    await t.db.runAsync(
      `INSERT INTO sport_sessions (id, activity_id, performed_at, local_date, duration_sec, outcome, status, created_at, updated_at)
       VALUES ('s10d', 'walking', '2026-06-10T10:00:00.000Z', '2026-06-10', 600, 'free', 'active', '2026-06-10T10:00:00.000Z', '2026-06-10T10:00:00.000Z')`,
    );
    const lines = await getBilanSevenCategoryActivity(t.db, 'month', '2026-06-10');
    expect(lines).toHaveLength(HABIT_CATEGORIES.length + 1);
    expect(lines.map((l) => l.categoryId)).toEqual([...HABIT_CATEGORIES.map((c) => c.id), 'porn']);
    const sport = lines.find((l) => l.categoryId === 'sport');
    expect(sport?.count).toBeGreaterThanOrEqual(1);
    t.close();
  });

  test('getPornDayActions — categoryId porn', async () => {
    const t = await openNodeSqliteDb();
    await t.db.runAsync(
      `INSERT INTO porn_main_sessions (id, status, started_at, ended_at, duration_sec, end_reason, created_at, updated_at)
       VALUES ('p10d', 'closed', '2026-06-11T10:00:00.000Z', '2026-06-11T10:30:00.000Z', 1800, 'voluntary', '2026-06-11T10:30:00.000Z', '2026-06-11T10:30:00.000Z')`,
    );
    const actions = await getPornDayActions(t.db, '2026-06-11');
    expect(actions.length).toBeGreaterThanOrEqual(1);
    expect(actions[0]?.categoryId).toBe('porn');
    t.close();
  });
});

describe('V1-10D — ChronoPanelShell branché', () => {
  test('AbstinenceChronoPanel et ScreenFreeTracker utilisent le shell', () => {
    const abs = fs.readFileSync(path.join(__dirname, '../design-system/AbstinenceChronoPanel.tsx'), 'utf8');
    const sf = fs.readFileSync(path.join(__dirname, '../design-system/ScreenFreeTracker.tsx'), 'utf8');
    expect(abs).toMatch(/ChronoPanelShell/);
    expect(sf).toMatch(/ChronoPanelShell/);
  });
});