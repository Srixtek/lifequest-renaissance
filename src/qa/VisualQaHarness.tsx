import React, { useEffect, useMemo, useState } from 'react';
import { PixelRatio, Pressable, ScrollView, Text, View } from 'react-native';
import { CombatPanel } from '../design-system/CombatPanel';
import { GlobalRewardOverlay } from '../design-system/GlobalRewardOverlay';
import { HeroInventairePanel } from '../design-system/hero/HeroInventairePanel';
import { HeroPersonnagePanel } from '../design-system/hero/HeroPersonnagePanel';
import { HeroSkillTreeGrid } from '../design-system/hero/HeroSkillTreeGrid';
import { EloriaCampaignPanel } from '../design-system/EloriaCampaignPanel';
import { KingdomZoneGrid } from '../design-system/KingdomZoneGrid';
import { FantasyPanel } from '../design-system/FantasyPanel';
import { Body, Chip } from '../design-system/ui';
import { ThemeProvider } from '../design-system/ThemeProvider';
import { spacing, typography } from '../design-system/theme';
import { showRewardNotification } from '../state/rewardNotificationStore';
import {
  fixtureCombatOutcome,
  fixtureCombatTurn,
  fixtureHero,
  VISUAL_QA_SCREEN_ORDER,
  visualFixtures,
  type VisualQaScreenId,
} from './visualFixtures';

const NOOP = () => undefined;
const NOOP_ASYNC = async () => true;

type Props = {
  initialScreen?: VisualQaScreenId;
  initialCombatVictory?: boolean;
  /** Mode capture : labels explicites pour interactions simulées */
  demoMode?: boolean;
  showOverlay?: boolean;
};

export function VisualQaHarness({
  initialScreen = 'combat',
  initialCombatVictory = false,
  demoMode = true,
  showOverlay = true,
}: Props) {
  const [screen, setScreen] = useState<VisualQaScreenId>(initialScreen);
  const [simulateFx, setSimulateFx] = useState(initialCombatVictory);
  const turn = useMemo(() => fixtureCombatTurn(), []);
  const outcome = useMemo(() => fixtureCombatOutcome(), []);
  const hero = useMemo(() => fixtureHero(), []);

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

  useEffect(() => {
    if (showOverlay) {
      triggerOverlay();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps — capture initiale R11
  }, [showOverlay]);

  const content = () => {
    switch (screen) {
      case 'home':
        return (
          <FantasyPanel>
            <Text style={typography.title}>Campement — fixture A</Text>
            <Body muted>
              Résumé accueil statique (CampChronoSummaries reste couplé à SQLite en prod).
            </Body>
            <View style={{ gap: spacing.sm }}>
              <Text style={typography.body}>💨 Vape · 1h02 · 2 paliers à confirmer</Text>
              <Text style={typography.body}>🍷 Alcool · J+3 abstinence</Text>
              <Text style={typography.body}>Que faire : valider paliers, forge niveau 2</Text>
            </View>
          </FantasyPanel>
        );
      case 'character':
        return (
          <View>
            <Text style={typography.caption}>Fixture C — Personnage</Text>
          <HeroPersonnagePanel
            {...hero}
            busy={false}
            onEquipSlot={NOOP}
            onUnequip={NOOP_ASYNC}
            onSelectTab={NOOP}
          />
          </View>
        );
      case 'inventory':
        return (
          <View>
            <Text style={typography.caption}>Fixture B — Inventaire</Text>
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
          <FantasyPanel>
            <Text style={typography.title}>Forge — fixture D</Text>
            <Body muted>
              Panneau interactif nécessite SQLite. QA : ouvrir /kingdom/forge sur appareil natif. Ici : fiche équipement statique.
            </Body>
            <Text style={{ ...typography.body, marginTop: spacing.md }}>Dague rouillée (+1) · cotte émeraude</Text>
          </FantasyPanel>
        );
      case 'combat':
        return (
          <View>
            <Text style={typography.caption}>Fixture E — Combat</Text>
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
        );
      case 'habits':
        return (
          <FantasyPanel>
            <Text style={typography.title}>Habitudes — fixture F</Text>
            <Chip label="Vape" selected onPress={NOOP} />
            <Chip label="Alcool" onPress={NOOP} />
            <Body muted>
              Blocs trackers complets sur /goals?mode=habitudes (hors harness sans DB).
            </Body>
          </FantasyPanel>
        );
      case 'missions':
        return (
          <FantasyPanel>
            <Text style={typography.title}>Missions — fixture G</Text>
            <Body>Quête du jour : marche 15 min (+6 or)</Body>
            <Body muted>Quête hebdo : 3 séances sport</Body>
          </FantasyPanel>
        );
      case 'chronos':
        return (
          <FantasyPanel>
            <Text style={typography.title}>Chronos — fixture H</Text>
            <Body>Vape 1h02 · Alcool J+3 · Sport en cours</Body>
          </FantasyPanel>
        );
      case 'skills':
        return (
          <View>
            <Text style={typography.caption}>Fixture I — Compétences</Text>
            <HeroSkillTreeGrid board={visualFixtures.skillBoard} onSelect={NOOP} />
          </View>
        );
      case 'kingdom':
        return (
          <View>
            <Text style={typography.caption}>Fixture J1 — Royaume</Text>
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
        );
      case 'campaign':
        return (
          <View>
            <Text style={typography.caption}>Fixture J2 — Campagne</Text>
            <EloriaCampaignPanel
              campaign={visualFixtures.campaignFixture}
              busy={false}
              combatOpen={false}
              onStartStage={NOOP}
              onResume={NOOP}
            />
          </View>
        );
      case 'bilan':
        return (
          <FantasyPanel>
            <Text style={typography.title}>Bilan — fixture J3</Text>
            <Body>Or gagné cette semaine : 42</Body>
            <Body muted>Actions réelles : vape 2 · sport 1</Body>
          </FantasyPanel>
        );
      default:
        return null;
    }
  };

  return (
    <ThemeProvider>
      <View style={{ flex: 1, padding: spacing.md, maxWidth: 520, alignSelf: 'center', width: '100%' }}>
        <Text style={{ ...typography.caption, color: '#7a9a8a', marginBottom: spacing.xs }}>
          Harness V1-09G · fixtures statiques · scale {PixelRatio.getFontScale().toFixed(2)} ·{' '}
          {demoMode ? 'interactions simulées' : 'lecture seule'}
        </Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: spacing.sm }}>
          <View style={{ flexDirection: 'row', gap: spacing.xs, paddingBottom: spacing.xs }}>
            {VISUAL_QA_SCREEN_ORDER.map((s) => (
              <Chip
                key={s.id}
                label={`${s.fixture} ${s.label}`}
                selected={screen === s.id}
                onPress={() => setScreen(s.id)}
              />
            ))}
          </View>
        </ScrollView>
        {screen === 'combat' && demoMode ? (
          <Pressable onPress={() => setSimulateFx((v) => !v)} style={{ marginBottom: spacing.sm }}>
            <Text style={typography.caption}>
              {simulateFx ? '[Simulé] Issue victoire' : '[Simulé] Tour en cours — taper pour basculer'}
            </Text>
          </Pressable>
        ) : null}
        {demoMode ? (
          <Pressable onPress={triggerOverlay} style={{ marginBottom: spacing.sm }}>
            <Text style={typography.caption}>[Simulé] Déclencher overlay récompense</Text>
          </Pressable>
        ) : null}
        <ScrollView nestedScrollEnabled style={{ flex: 1 }}>
          {content()}
        </ScrollView>
        {showOverlay ? <GlobalRewardOverlay /> : null}
      </View>
    </ThemeProvider>
  );
}