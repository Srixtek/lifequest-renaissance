import React, { useEffect, useMemo, useState } from 'react';
import { PixelRatio, Pressable, ScrollView, Text, View } from 'react-native';
import { CombatPanel } from '../design-system/CombatPanel';
import { GlobalRewardOverlay } from '../design-system/GlobalRewardOverlay';
import { HeroInventairePanel } from '../design-system/hero/HeroInventairePanel';
import { HeroPersonnagePanel } from '../design-system/hero/HeroPersonnagePanel';
import { HeroSkillTreeGrid } from '../design-system/hero/HeroSkillTreeGrid';
import { EloriaCampaignPanel } from '../design-system/EloriaCampaignPanel';
import { KingdomZoneGrid } from '../design-system/KingdomZoneGrid';
import { ThemeProvider } from '../design-system/ThemeProvider';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { spacing, typography } from '../design-system/theme';
import { showRewardNotification } from '../state/rewardNotificationStore';
import { VisualQaProdPanels } from './VisualQaProdPanels';
import { ForgeEquipmentPanel } from '../design-system/ForgeEquipmentPanel';
import { BuildingUpgradeCard } from '../design-system/kingdom/BuildingUpgradeCard';
import { EquipmentCatalogGrid } from './EquipmentCatalogGrid';
import { VisualRpgCompositionPlates } from './VisualRpgCompositionPlates';
import {
  fixtureCombatOutcome,
  fixtureCombatTurn,
  fixtureHero,
  fixtureForgeDashboard,
  fixtureSkillBoard,
  VISUAL_QA_SCREEN_ORDER,
  visualFixtures,
  type VisualQaScreenId,
} from './visualFixtures';
import type { ClassId } from '../domain/models/types';

const NOOP = () => undefined;
const NOOP_ASYNC = async () => true;

const PROD_PANEL_SCREENS: VisualQaScreenId[] = [
  'home',
  'habits',
  'missions',
  'chronos',
  'bilan',
  'bilan-sport',
  'bilan-alcool',
  'daily-vape',
  'daily-alcool',
  'daily-sport',
  'daily-proches',
  'daily-sans-ecran',
  'daily-porn',
  'daily-divers',
  'forge',
];

type Props = {
  initialScreen?: VisualQaScreenId;
  initialCombatVictory?: boolean;
  demoMode?: boolean;
  showOverlay?: boolean;
  classId?: ClassId;
  dbReady?: boolean;
  seedError?: string | null;
  /** Si vrai, les écrans prod attendent le seed (sinon fixtures). */
  requireProdDb?: boolean;
  /** Captures I-A : panneaux prod (Vite). Jest RPG garde les montages fixture légers. */
  dailyProdMode?: boolean;
};

export function VisualQaHarness({
  initialScreen = 'combat',
  initialCombatVictory = false,
  demoMode = true,
  showOverlay = true,
  classId = 'rodeur',
  dbReady = false,
  seedError = null,
  requireProdDb = false,
  dailyProdMode = false,
}: Props) {
  const [screen, setScreen] = useState<VisualQaScreenId>(initialScreen);
  const [simulateFx, setSimulateFx] = useState(initialCombatVictory);
  const turn = useMemo(() => fixtureCombatTurn(), []);
  const outcome = useMemo(() => fixtureCombatOutcome(), []);
  const hero = useMemo(() => fixtureHero(classId), [classId]);
  const skillBoard = useMemo(() => fixtureSkillBoard(classId), [classId]);

  useEffect(() => {
    if (showOverlay) {
      showRewardNotification({
        actionLabel: 'Action simulée (QA)',
        icon: '✨',
        netGoldTotal: 4,
        grossGoldTotal: 7,
        debtAbsorbedTotal: 3,
        realAction: {
          baseGold: 4,
          baseBreakdown: { grossGold: 7, netGold: 4, debtAbsorbed: 3 },
        },
      });
    }
  }, [showOverlay]);

  const triggerOverlay = () => {
    showRewardNotification({
      actionLabel: 'Action simulée (QA)',
      icon: '✨',
      netGoldTotal: 4,
      grossGoldTotal: 7,
      debtAbsorbedTotal: 3,
      realAction: {
        baseGold: 4,
        baseBreakdown: { grossGold: 7, netGold: 4, debtAbsorbed: 3 },
      },
    });
  };

  const fixtureLabel = VISUAL_QA_SCREEN_ORDER.find((s) => s.id === screen)?.fixture ?? '?';

  const needsProdDb = requireProdDb && PROD_PANEL_SCREENS.includes(screen);
  const contentReady = !needsProdDb || dbReady;

  const content = () => {
    if (dailyProdMode && PROD_PANEL_SCREENS.includes(screen)) {
      return <VisualQaProdPanels screen={screen} />;
    }
    switch (screen) {
      case 'home':
        return (
          <View accessibilityLabel={`Fixture A`} testID="visual-qa-fixture-A">
            <Text style={typography.title}>Accueil</Text>
          </View>
        );
      case 'habits':
        return (
          <View accessibilityLabel={`Fixture F`} testID="visual-qa-fixture-F">
            <Text style={typography.title}>Habitudes</Text>
          </View>
        );
      case 'missions':
        return (
          <View accessibilityLabel={`Fixture G`} testID="visual-qa-fixture-G">
            <Text style={typography.title}>Missions</Text>
          </View>
        );
      case 'chronos':
        return (
          <View accessibilityLabel={`Fixture H`} testID="visual-qa-fixture-H">
            <Text style={typography.title}>Chronos actifs</Text>
          </View>
        );
      case 'bilan':
        return (
          <View accessibilityLabel={`Fixture J3`} testID="visual-qa-fixture-J3">
            <Text style={typography.title}>Bilan — production</Text>
          </View>
        );
      case 'character':
        return (
          <View accessibilityLabel={`Fixture ${fixtureLabel}`} testID={`visual-qa-fixture-${fixtureLabel}`}>
            <View testID="visual-qa-marker-hero-slots">
              <HeroPersonnagePanel
                {...hero}
                busy={false}
                onEquipSlot={NOOP}
                onUnequip={NOOP_ASYNC}
                onSelectTab={NOOP}
              />
            </View>
          </View>
        );
      case 'inventory':
        return (
          <View accessibilityLabel={`Fixture B`} testID="visual-qa-fixture-B">
            <HeroInventairePanel
              forged={visualFixtures.forgedRows}
              equipment={visualFixtures.equipmentSlots}
              inventory={visualFixtures.inventory}
              busy={false}
              pendingSlot={null}
              onEquip={NOOP_ASYNC}
              onSell={NOOP_ASYNC}
              resaleByCatalog={visualFixtures.resaleByCatalog}
              onToggleFavorite={NOOP}
              onToggleProtected={NOOP}
            />
          </View>
        );
      case 'forge':
        return (
          <View accessibilityLabel={`Fixture D`} testID="visual-qa-fixture-D">
            <View testID="visual-qa-marker-forge">
              <BuildingUpgradeCard
                buildingId="forge"
                label="Forge"
                levelLabel="Atelier maîtrisé"
                level={2}
                maxLevel={2}
                effectSummary="Dégâts +8"
                nextEffectSummary={null}
                nextLevel={null}
                upgradeCost={null}
                canUpgrade={false}
                busy={false}
                confirmOpen={false}
                onRequestUpgrade={NOOP}
                onConfirm={NOOP}
                onCancelConfirm={NOOP}
              />
              <ForgeEquipmentPanel
                busy={false}
                onMessage={NOOP}
                onRefresh={async () => undefined}
                resolvePreviewDashboard={fixtureForgeDashboard}
              />
            </View>
          </View>
        );
      case 'equipment-grid':
        return (
          <View accessibilityLabel="Fixture équipement" testID="visual-qa-fixture-equipment">
            <EquipmentCatalogGrid />
          </View>
        );
      case 'combat-boss':
        return (
          <View accessibilityLabel="Fixture combat boss" testID="visual-qa-fixture-combat-boss">
            <View testID="visual-qa-marker-combat-actions">
              <CombatPanel
                combat={{
                  ...fixtureCombatTurn('forest_mist_sovereign').combat,
                  enemyHp: 48,
                  enemyHpMax: 120,
                  enemyPhase: 1,
                }}
                classId={turn.classId}
                skillLabel="Tir précis"
                skillReady
                potionsLeft={2}
                potionStocks={{ potion_heal: 1, potion_focus: 0, potion_guard: 2 }}
                busy={false}
                combatMode="campaign"
                regionId="forest"
                onAttack={NOOP}
                onDefend={NOOP}
                onSkill={NOOP}
                onPotion={NOOP}
              />
            </View>
          </View>
        );
      case 'combat':
        return (
          <View accessibilityLabel={`Fixture E`} testID="visual-qa-fixture-E">
            <View testID="visual-qa-marker-combat-actions">
              <CombatPanel
                combat={simulateFx ? outcome.combat : turn.combat}
                classId={turn.classId}
                skillLabel="Tir précis"
                skillReady
                potionsLeft={2}
                potionStocks={{ potion_heal: 1, potion_focus: 0, potion_guard: 2 }}
                busy={false}
                combatMode="campaign"
                regionId="forest"
                onAttack={NOOP}
                onDefend={NOOP}
                onSkill={NOOP}
                onPotion={NOOP}
              />
            </View>
          </View>
        );
      case 'skills':
        return (
          <View accessibilityLabel={`Fixture I`} testID="visual-qa-fixture-I">
            <View testID="visual-qa-marker-skills-6">
              <HeroSkillTreeGrid board={skillBoard} onSelect={NOOP} />
            </View>
          </View>
        );
      case 'kingdom':
        return (
          <View accessibilityLabel={`Fixture J1`} testID="visual-qa-fixture-J1">
            <View testID="visual-qa-marker-kingdom-buildings">
              <KingdomZoneGrid
                rempartsLevel={2}
                trainingLevel={1}
                bastionLevel={1}
                forgeBuildingLevel={2}
                campaignCleared={3}
                campaignTotal={100}
                campaignZone="Forêt"
                onZone={NOOP}
                onCampaign={NOOP}
              />
            </View>
          </View>
        );
      case 'campaign':
        return (
          <View accessibilityLabel={`Fixture J2`} testID="visual-qa-fixture-J2">
            <EloriaCampaignPanel
              campaign={visualFixtures.campaignFixture}
              busy={false}
              combatOpen={false}
              onStartStage={NOOP}
              onResume={NOOP}
            />
          </View>
        );
      case 'rpg-plates':
        return (
          <View testID="visual-qa-fixture-plates">
            <VisualRpgCompositionPlates />
          </View>
        );
      default:
        return null;
    }
  };

  if (seedError) {
    return (
      <SafeAreaProvider>
        <ThemeProvider>
        <View testID="visual-qa-error" style={{ flex: 1, padding: spacing.md, justifyContent: 'center' }}>
          <Text style={typography.subtitle}>Seed QA refusé</Text>
          <Text style={typography.caption}>{seedError}</Text>
        </View>
        </ThemeProvider>
      </SafeAreaProvider>
    );
  }

  if (needsProdDb && !dbReady) {
    return (
      <SafeAreaProvider>
        <ThemeProvider>
        <View testID="visual-qa-loading" style={{ flex: 1, padding: spacing.md, justifyContent: 'center' }}>
          <Text style={typography.body}>Chargement contenu QA…</Text>
        </View>
        </ThemeProvider>
      </SafeAreaProvider>
    );
  }

  const body = (
    <View
      testID={contentReady ? 'visual-qa-ready' : 'visual-qa-loading'}
      style={{ flex: 1, padding: demoMode ? spacing.md : spacing.sm, maxWidth: 520, alignSelf: 'center', width: '100%' }}
    >
      {demoMode ? (
        <>
          <Text style={{ ...typography.caption, color: '#7a9a8a', marginBottom: spacing.xs }}>
            Harness V1-10E-R · fixtures + composants prod · scale {PixelRatio.getFontScale().toFixed(2)} · interactions
            simulées
          </Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: spacing.sm }}>
            <View style={{ flexDirection: 'row', gap: spacing.xs, paddingBottom: spacing.xs }}>
              {VISUAL_QA_SCREEN_ORDER.map((s) => (
                <Pressable key={s.id} onPress={() => setScreen(s.id)}>
                  <Text style={typography.caption}>
                    {s.fixture} {s.label}
                    {screen === s.id ? ' ●' : ''}
                  </Text>
                </Pressable>
              ))}
            </View>
          </ScrollView>
          {screen === 'combat' ? (
            <Pressable onPress={() => setSimulateFx((v) => !v)} style={{ marginBottom: spacing.sm }}>
              <Text style={typography.caption}>
                {simulateFx ? '[Simulé] Issue victoire' : '[Simulé] Tour en cours — taper pour basculer'}
              </Text>
            </Pressable>
          ) : null}
          <Pressable onPress={triggerOverlay} style={{ marginBottom: spacing.sm }}>
            <Text style={typography.caption}>[Simulé] Déclencher overlay récompense</Text>
          </Pressable>
        </>
      ) : null}
      <ScrollView
        nestedScrollEnabled={demoMode}
        style={{ flex: 1 }}
        contentContainerStyle={{ paddingBottom: spacing.lg }}
        testID="visual-qa-scroll-root"
      >
        {content()}
      </ScrollView>
      {showOverlay ? <GlobalRewardOverlay /> : null}
    </View>
  );

  return (
    <SafeAreaProvider>
      <ThemeProvider>{body}</ThemeProvider>
    </SafeAreaProvider>
  );
}