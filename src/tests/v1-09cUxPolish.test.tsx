import React from 'react';
import * as fs from 'fs';
import * as path from 'path';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { inventoryGridColumns } from '../design-system/ux/adaptiveGrid';
import { ItemTile } from '../design-system/ux/ItemTile';
import { ThemeProvider } from '../design-system/ThemeProvider';
import { regionIdForCampaignFight, regionIdForStageNumber } from '../domain/rules/campaignRegion';
import { segmentsFromPoints } from '../design-system/bilanChartSegments';

describe('V1-09C — Lot A inventaire & personnage', () => {
  test('grille adaptative colonnes', () => {
    expect(inventoryGridColumns(220, 1)).toBe(2);
    expect(inventoryGridColumns(300, 1)).toBe(3);
    expect(inventoryGridColumns(380, 1)).toBe(3);
    expect(inventoryGridColumns(420, 1)).toBe(4);
  });

  test('inventaire — potions, filtres, sans cycle', () => {
    const src = fs.readFileSync(path.join(__dirname, '../design-system/hero/HeroInventairePanel.tsx'), 'utf8');
    expect(src).toMatch(/potions/);
    expect(src).toMatch(/sellFrozen/);
    expect(src).not.toMatch(/acquisitionCycleId\.slice/);
    expect(src).toMatch(/useContainerGridColumns|useInventoryGridColumns/);
  });

  test('paper doll — fiche au tap (pas long press seul)', () => {
    const src = fs.readFileSync(path.join(__dirname, '../design-system/hero/HeroPaperDoll.tsx'), 'utf8');
    expect(src).toMatch(/DetailSheet/);
    expect(src).toMatch(/Retirer/);
    expect(src).not.toMatch(/onLongPress/);
  });

  test('arbre compétences — arêtes prérequis', () => {
    const src = fs.readFileSync(path.join(__dirname, '../design-system/hero/HeroSkillTreeGrid.tsx'), 'utf8');
    expect(src).toMatch(/pyramidRows/);
    expect(src).toMatch(/connectorBranch/);
  });
});

describe('V1-09C — Lot B accueil & navigation', () => {
  test('CampChronoSummaries — tick local', () => {
    const src = fs.readFileSync(path.join(__dirname, '../design-system/CampChronoSummaries.tsx'), 'utf8');
    expect(src).toMatch(/setInterval/);
    expect(src).toMatch(/safeElapsedSec/);
    expect(src).toMatch(/Récupérer points/);
    expect(src).toMatch(/claimVapeRewards/);
  });

  test('goals — deep link catégorie', () => {
    const src = fs.readFileSync(path.join(__dirname, '../../app/(tabs)/goals.tsx'), 'utf8');
    expect(src).toMatch(/habitCategory/);
    expect(src).toMatch(/paramHabitCategory/);
  });
});

describe('V1-09C — Lot C royaume & forge', () => {
  test('routes royaume dédiées', () => {
    for (const route of ['forge', 'bastion', 'training', 'arena']) {
      expect(fs.existsSync(path.join(__dirname, `../../app/kingdom/${route}.tsx`))).toBe(true);
    }
  });

  test('forge — ItemTile et DetailSheet', () => {
    const src = fs.readFileSync(path.join(__dirname, '../design-system/ForgeEquipmentPanel.tsx'), 'utf8');
    expect(src).toMatch(/ItemTile/);
    expect(src).toMatch(/DetailSheet/);
  });
});

describe('V1-09C — Lot D combat', () => {
  test('adventure — pas de CombatPanel', () => {
    const adv = fs.readFileSync(path.join(__dirname, '../../app/(tabs)/adventure.tsx'), 'utf8');
    expect(adv).not.toMatch(/CombatPanel/);
    expect(adv).toMatch(/kingdom\/combat/);
  });

  test('région combat depuis étape active', () => {
    const regions = [
      { id: 'forest', stageStart: 1, stageEnd: 10 },
      { id: 'marsh', stageStart: 11, stageEnd: 20 },
    ];
    const stages = [
      { stageId: 'eloria_forest_01', number: 1 },
      { stageId: 'eloria_marsh_05', number: 15 },
    ];
    expect(regionIdForStageNumber(regions, 15)).toBe('marsh');
    expect(
      regionIdForCampaignFight(regions, stages, 'eloria_marsh_05', 1),
    ).toBe('marsh');
  });
});

describe('V1-09C — Lot E bilan', () => {
  test('barres null distinctes de zéro', () => {
    const charts = fs.readFileSync(path.join(__dirname, '../design-system/BilanCharts.tsx'), 'utf8');
    expect(charts).toMatch(/val == null/);
    const segs = segmentsFromPoints([
      { label: 'a', value: 0 },
      { label: 'b', value: null },
      { label: 'c', value: 1 },
    ]);
    expect(segs).toHaveLength(2);
  });
});

describe('V1-09C — ItemTile comportement', () => {
  test('ItemTile — appui', async () => {
    const onPress = jest.fn();
    await render(
      <ThemeProvider>
        <ItemTile label="Test" onPress={onPress} testID="tile-09c" />
      </ThemeProvider>,
    );
    fireEvent.press(screen.getByTestId('tile-09c'));
    expect(onPress).toHaveBeenCalled();
  });
});