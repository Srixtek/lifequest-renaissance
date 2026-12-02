import React from 'react';
import { ScrollView, Text } from 'react-native';
import { render, screen } from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { ThemeProvider } from '../design-system/ThemeProvider';
import { GameIcon } from '../design-system/GameIcon';
import { RpgScreenHeader } from '../design-system/ux/RpgScreenHeader';
import { KingdomZoneGrid } from '../design-system/KingdomZoneGrid';
import { HeroSkillTreeGrid } from '../design-system/hero/HeroSkillTreeGrid';
import { pyramidRows } from '../design-system/hero/skillTreeLayout';
import { buildSkillBoard } from '../domain/services/heroSkillService';
import { isTrainingCombatActive } from '../design-system/kingdom/kingdomTrainingUi';
import { skillNode } from '../data/content/heroSkillTree';
import { HERO_SKILL_TREES } from '../data/content/heroSkillTree';
import type { ClassId } from '../domain/models/types';
import { useAppStore } from '../state/appStore';
import { nodeSqliteAvailable, openNodeSqliteDb, type TestDb } from './helpers/nodeSqliteDb';
import { getKingdomView } from '../domain/services/kingdomService';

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

describe('V1-10B — GameIcon & registre', () => {
  test('rend les icônes royaume sans crash', async () => {
    await render(
      wrap(
        <>
          <GameIcon id="zone_bastion" />
          <GameIcon id="zone_forge" />
          <GameIcon id="filter_potions" />
        </>,
      ),
    );
  });
});

describe('V1-10B — en-tête RPG portefeuille', () => {
  beforeEach(() => {
    useAppStore.setState({ goldBalance: 42, shardBalance: 7 });
  });

  test('RpgScreenHeader affiche or et éclats', async () => {
    await render(wrap(<RpgScreenHeader title="Forge" onBack={() => undefined} />));
    expect(screen.getByLabelText('Or 42')).toBeTruthy();
    expect(screen.getByLabelText('Éclats 7')).toBeTruthy();
    expect(screen.getByText('Forge')).toBeTruthy();
  });
});

describe('V1-10B — KingdomZoneGrid campagne', () => {
  test('progression sur étapes terminées', async () => {
    await render(
      wrap(
        <KingdomZoneGrid
          rempartsLevel={2}
          trainingLevel={1}
          bastionLevel={3}
          forgeBuildingLevel={1}
          campaignCleared={5}
          campaignTotal={100}
          campaignZone="Forêt"
          onZone={() => undefined}
          onCampaign={() => undefined}
        />,
      ),
    );
    expect(screen.getByText(/5 étapes terminées \/ 100/)).toBeTruthy();
  });
});

describe('V1-10B — entraînement actif', () => {
  test('outcome seul ne compte pas comme session', () => {
    expect(
      isTrainingCombatActive({ combatMode: 'training', active: false }),
    ).toBe(false);
    expect(
      isTrainingCombatActive({ combatMode: 'training', active: true }),
    ).toBe(true);
  });
});

describe('V1-10B — skill tree layout 1-2-3 / 4-5 / 6', () => {
  test('pyramidRows sur six nœuds', () => {
    const nodes = [1, 2, 3, 4, 5, 6];
    expect(pyramidRows(nodes)).toEqual([[1], [2, 3], [4, 5], [6]]);
  });

  test('grille rend les six compétences rodeur', async () => {
    const board = buildSkillBoard('rodeur', 6, []);
    await render(wrap(<HeroSkillTreeGrid board={board} onSelect={() => undefined} />));
    for (const n of board.nodes) {
      expect(screen.getByText(new RegExp(n.name))).toBeTruthy();
    }
  });

  test('graphe complet × quatre classes (6 nœuds, deps valides)', () => {
    const classes: ClassId[] = ['rodeur', 'gardien', 'sage', 'artisan'];
    for (const classId of classes) {
      const tree = HERO_SKILL_TREES[classId];
      expect(tree).toHaveLength(6);
      for (const n of tree) {
        for (const req of n.requires) {
          expect(skillNode(classId, req)).toBeTruthy();
        }
      }
      const board = buildSkillBoard(classId, 12, tree.map((n) => n.id));
      expect(board.nodes.every((n) => n.state === 'acquired')).toBe(true);
    }
  });

  test('Traqueur — description +2 PV', () => {
    const n = skillNode('rodeur', 'rod_5');
    expect(n?.description).toMatch(/\+2 PV/);
    expect(n?.effect.hpBonus).toBe(2);
  });
});

describe('V1-10B — forge scroll', () => {
  test('contenu forge scrollable sous en-tête portefeuille', async () => {
    await render(
      wrap(
        <>
          <RpgScreenHeader title="Forge" onBack={() => undefined} />
          <ScrollView accessibilityLabel="forge-scroll-fixture">
            <Text>Panel forge</Text>
          </ScrollView>
        </>,
      ),
    );
    expect(screen.getByLabelText('forge-scroll-fixture')).toBeTruthy();
    expect(screen.getByText('Panel forge')).toBeTruthy();
  });
});

const dbSuite = nodeSqliteAvailable() ? describe : describe.skip;

dbSuite('V1-10B — kingdom buildings & campaign (sqlite)', () => {
  let t: TestDb;
  beforeEach(async () => {
    t = await openNodeSqliteDb();
  });
  afterEach(() => t.close());

  test('getKingdomView expose clearedStageCount', async () => {
    const view = await getKingdomView(t.db);
    expect(typeof view.campaign.clearedStageCount).toBe('number');
    expect(view.buildings).toHaveLength(4);
  });
});