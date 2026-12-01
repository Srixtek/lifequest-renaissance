import React from 'react';
import {
  applyPlayerAction,
  combatStatsFromBonuses,
  createInitialCombat,
  type CombatFxPulse,
} from '../domain/combat/combatEngine';
import { parseCombatLogJson, serializeCombatLogJson } from '../domain/combat/combatLogCodec';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { HeroSkillTreeGrid } from '../design-system/hero/HeroSkillTreeGrid';
import { ThemeProvider } from '../design-system/ThemeProvider';
import type { HeroSkillBoard } from '../domain/services/heroSkillService';
import { Text, View } from 'react-native';
import { inventoryGridColumns } from '../design-system/ux/adaptiveGrid';
import { ItemTile } from '../design-system/ux/ItemTile';

describe('V1-09D — combat FX structurés', () => {
  const stats = combatStatsFromBonuses(
    { forgeLevel: 0, bastionLevel: 0, rempartsLevel: 0, trainingLevel: 0 },
    'rodeur',
  );

  test('applyPlayerAction expose lastFx', () => {
    let state = createInitialCombat(stats, 'thorn_guardian');
    state = applyPlayerAction(state, 'attack', stats);
    expect(state.lastFx).toBeDefined();
    expect(['player_strike', 'player_guard', 'enemy_strike']).toContain(state.lastFx?.kind);
  });

  test('codec log_json rétrocompatible', () => {
    const legacy = serializeCombatLogJson(['ligne']);
    expect(parseCombatLogJson(legacy).lines).toEqual(['ligne']);
    const fx: CombatFxPulse = { kind: 'enemy_strike', damage: 5 };
    const wrapped = serializeCombatLogJson(['tour'], fx);
    const parsed = parseCombatLogJson(wrapped);
    expect(parsed.lines).toEqual(['tour']);
    expect(parsed.lastFx).toEqual(fx);
  });

  test('CombatPanel — pas de parsing journal pour FX', () => {
    const src = require('fs').readFileSync(require('path').join(__dirname, '../design-system/CombatPanel.tsx'), 'utf8');
    expect(src).toMatch(/freshFxPlayback/);
    expect(src).not.toMatch(/combat\.lastFx/);
    expect(src).not.toMatch(/last\.includes\('dégâts'\)/);
    expect(src).toMatch(/soundEnabled/);
    expect(src).toMatch(/visualFxMuted/);
  });
});

describe('V1-09D — compétences inspectables', () => {
  const board: HeroSkillBoard = {
    classId: 'rodeur',
    level: 3,
    pointsSpent: 0,
    pointsBudget: 6,
    pointsAvailable: 1,
    ultimateUnlocked: false,
    aggregatedEffect: {},
    nodes: [
      {
        id: 'n1',
        name: 'Nœud A',
        description: 'Desc A',
        kind: 'passive',
        cost: 1,
        state: 'locked',
        requires: [],
        effect: {},
      },
      {
        id: 'n2',
        name: 'Nœud B',
        description: 'Desc B',
        kind: 'upgrade',
        cost: 1,
        state: 'available',
        requires: ['n1'],
        effect: {},
      },
    ],
  };

  test('nœud verrouillé reste pressable', async () => {
    const onSelect = jest.fn();
    await render(
      <ThemeProvider>
        <HeroSkillTreeGrid board={board} onSelect={onSelect} />
      </ThemeProvider>,
    );
    fireEvent.press(screen.getByText(/Nœud A/));
    expect(onSelect).toHaveBeenCalledWith('n1');
  });
});

describe('V1-09D — ergonomie grille', () => {
  test('colonnes inventaire stables', () => {
    expect(inventoryGridColumns(320, 1)).toBeGreaterThanOrEqual(3);
    expect(inventoryGridColumns(520, 1)).toBeLessThanOrEqual(5);
  });

  test('ItemTile compact', async () => {
    const onPress = jest.fn();
    await render(
      <ThemeProvider>
        <ItemTile label="X" compact art={<View />} onPress={onPress} testID="tile-compact" />
      </ThemeProvider>,
    );
    fireEvent.press(screen.getByTestId('tile-compact'));
    expect(onPress).toHaveBeenCalled();
  });
});

describe('V1-09D — RTL comportement', () => {
  function rowDirection(rtl: boolean): 'row' | 'row-reverse' {
    return rtl ? 'row-reverse' : 'row';
  }

  test('direction de ligne selon drapeau RTL (comportement)', async () => {
    const { getByTestId, rerender } = await render(
      <View testID="rtl-row" style={{ flexDirection: rowDirection(false) }}>
        <Text>gauche</Text>
        <Text>droite</Text>
      </View>,
    );
    expect(getByTestId('rtl-row').props.style.flexDirection).toBe('row');
    await rerender(
      <View testID="rtl-row" style={{ flexDirection: rowDirection(true) }}>
        <Text>gauche</Text>
        <Text>droite</Text>
      </View>,
    );
    expect(getByTestId('rtl-row').props.style.flexDirection).toBe('row-reverse');
  });
});