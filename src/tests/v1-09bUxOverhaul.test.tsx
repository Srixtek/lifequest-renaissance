import React from 'react';
import * as fs from 'fs';
import * as path from 'path';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { ItemTile } from '../design-system/ux/ItemTile';
import { ThemeProvider } from '../design-system/ThemeProvider';
import {
  buildLiveHeroStats,
  formatStatLine,
  previewHeroDamage,
  previewHeroHpMax,
} from '../design-system/hero/heroScreenModel';
import { HERO_BASE_HP } from '../data/content/kingdom';
import { segmentsFromPoints } from '../design-system/bilanChartSegments';

describe('V1-09B — UX overhaul Priority 1', () => {
  test('stats fiche = init combat moteur', () => {
    const stats = buildLiveHeroStats(
      [{ catalogId: 'eq_dague_rustique', upgradeLevel: 1 }],
      { forgeLevel: 2, bastionLevel: 1, rempartsLevel: 0, trainingLevel: 0 },
      'rodeur',
      { attackBonus: 1, hpBonus: 2 },
    );
    expect(previewHeroHpMax(stats)).toBe(HERO_BASE_HP + 2 + (stats.bastionHpBonus ?? 0) + (stats.equipmentHp ?? 0));
    expect(previewHeroDamage(stats)).toBeGreaterThan(stats.baseDamage);
    expect(formatStatLine(stats)).toMatch(/dégâts/);
  });

  test('inventaire — pas de libellé Mauvais slot', () => {
    const src = fs.readFileSync(path.join(__dirname, '../design-system/hero/HeroInventairePanel.tsx'), 'utf8');
    expect(src).not.toMatch(/Mauvais slot/);
    expect(src).toMatch(/DetailSheet/);
    expect(src).toMatch(/ItemTile/);
  });

  test('character — reset pendingSlot (onglet, back, app background)', () => {
    const src = fs.readFileSync(path.join(__dirname, '../../app/(tabs)/character.tsx'), 'utf8');
    expect(src).toMatch(/t !== 'inventaire'\) setPendingSlot\(null\)/);
    expect(src).toMatch(/hardwareBackPress/);
    expect(src).toMatch(/state !== 'active'\) setPendingSlot\(null\)/);
  });

  test('camp — résumés chrono, pas VapeTracker complet', () => {
    const camp = fs.readFileSync(path.join(__dirname, '../../app/(tabs)/camp.tsx'), 'utf8');
    expect(camp).toMatch(/CampChronoSummaries/);
    expect(camp).not.toMatch(/<VapeTracker/);
  });

  test('quêtes — onglets Habitudes et Missions', () => {
    const goals = fs.readFileSync(path.join(__dirname, '../../app/(tabs)/goals.tsx'), 'utf8');
    expect(goals).toMatch(/label="Habitudes"/);
    expect(goals).toMatch(/label="Missions"/);
    expect(goals).toMatch(/mode === 'missions'/);
  });

  test('ItemTile — rendu et appui', async () => {
    const onPress = jest.fn();
    await render(
      <ThemeProvider>
        <ItemTile label="Épée" sublabel="+1" onPress={onPress} testID="tile-test" />
      </ThemeProvider>,
    );
    fireEvent.press(screen.getByTestId('tile-test'));
    expect(onPress).toHaveBeenCalled();
  });
});

describe('V1-09B — UX overhaul Priority 2', () => {
  test('grille royaume — 4 cases bastion/forge/remparts/entraînement', () => {
    const grid = fs.readFileSync(path.join(__dirname, '../design-system/KingdomZoneGrid.tsx'), 'utf8');
    expect(grid).toMatch(/Bastion/);
    expect(grid).toMatch(/Forge/);
    expect(grid).toMatch(/Remparts/);
    expect(grid).toMatch(/Entraînement/);
    expect(grid).not.toMatch(/label: 'Arène'/);
    expect(grid).not.toMatch(/trainingUnlocked/);
  });

  test('campagne — entrée séparée', () => {
    const grid = fs.readFileSync(path.join(__dirname, '../design-system/KingdomZoneGrid.tsx'), 'utf8');
    expect(grid).toMatch(/onCampaign/);
    expect(grid).toMatch(/Campagne/);
  });

  test('Bilan — segments coupés aux null', () => {
    const segs = segmentsFromPoints([
      { label: 'a', value: 1 },
      { label: 'b', value: null },
      { label: 'c', value: 2 },
    ]);
    expect(segs).toHaveLength(2);
    const charts = fs.readFileSync(path.join(__dirname, '../design-system/BilanCharts.tsx'), 'utf8');
    expect(charts).toMatch(/segments\.map/);
  });

  test('DailyQuestsBlock — garde recharge concurrente', () => {
    const src = fs.readFileSync(path.join(__dirname, '../design-system/DailyQuestsBlock.tsx'), 'utf8');
    expect(src).toMatch(/reloadInFlight/);
  });
});