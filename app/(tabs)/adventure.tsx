import { useCallback } from 'react';
import { Text, View } from 'react-native';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { Body, Button, TabScrollView } from '@/src/design-system/ui';
import { FantasyPanel } from '@/src/design-system/FantasyPanel';
import { KingdomZoneGrid } from '@/src/design-system/KingdomZoneGrid';
import { TabWalletTitleBar } from '@/src/design-system/ux/TabWalletTitleBar';
import { spacing, typography, useThemedStyles } from '@/src/design-system/theme';
import type { KingdomZone } from '@/src/design-system/KingdomScene';
import { useKingdomScreen } from '@/src/design-system/kingdom/useKingdomScreen';
import { SecondaryLink } from '@/src/design-system/ui';

export default function AdventureScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ openCombat?: string; openForge?: string }>();
  const { kingdom, msg, busy, load } = useKingdomScreen();
  const styles = useThemedStyles(() => ({
    hint: { marginTop: spacing.sm },
  }));

  useFocusEffect(
    useCallback(() => {
      const openForge = params.openForge === '1';
      const openCombat = params.openCombat === '1';
      if (!openForge && !openCombat) return;
      router.setParams({ openForge: undefined, openCombat: undefined });
      if (openForge) router.push('/kingdom/forge');
      if (openCombat) router.push('/kingdom/combat');
    }, [params.openCombat, params.openForge, router]),
  );

  const onZone = (zone: KingdomZone) => {
    if (zone === 'remparts') {
      router.push('/kingdom/remparts');
      return;
    }
    if (zone === 'bastion') {
      router.push('/kingdom/bastion');
      return;
    }
    if (zone === 'forge') {
      router.push('/kingdom/forge');
      return;
    }
    if (zone === 'training') {
      router.push('/kingdom/training');
      return;
    }
    if (zone === 'combat') {
      const campaignInProgress =
        kingdom?.combat.combatMode === 'campaign' &&
        kingdom.combat.active;
      if (campaignInProgress) {
        router.push('/kingdom/campaign');
        return;
      }
      router.push('/kingdom/arena');
    }
  };

  if (!kingdom) {
    return (
      <TabScrollView>
        <Body muted>Chargement du royaume…</Body>
      </TabScrollView>
    );
  }

  const combatResume = kingdom.combat.active
    ? kingdom.combat.combatMode === 'campaign'
      ? 'Campagne'
      : kingdom.combat.combatMode === 'training'
        ? 'Entraînement'
        : 'Arène'
    : null;

  const combatResumeHref = (() => {
    if (!kingdom.combat.active) return null;
    if (kingdom.combat.combatMode === 'campaign') return '/kingdom/campaign';
    if (kingdom.combat.combatMode === 'training') return '/kingdom/training';
    return '/kingdom/combat';
  })();

  return (
    <TabScrollView header={<TabWalletTitleBar title="Royaume" />}>
      <FantasyPanel accent>
        <Body muted>
          {`Forge : ${kingdom.forge.label} (+${kingdom.forge.damageBonus} dégâts). ${
            kingdom.hasTrophy ? 'Bannière du bastion obtenue.' : 'Première victoire arène : bannière.'
          }`}
        </Body>
      </FantasyPanel>
      <KingdomZoneGrid
        rempartsLevel={kingdom.buildings.find((b) => b.id === 'remparts')?.level ?? 0}
        trainingLevel={kingdom.buildings.find((b) => b.id === 'training')?.level ?? 0}
        bastionLevel={kingdom.buildings.find((b) => b.id === 'bastion')?.level ?? 0}
        forgeBuildingLevel={kingdom.buildings.find((b) => b.id === 'forge')?.level ?? 0}
        campaignZone={kingdom.campaign.zoneName}
        campaignCleared={kingdom.campaign.clearedStageCount}
        campaignTotal={kingdom.campaign.stages.length}
        onZone={onZone}
        onCampaign={() => router.push('/kingdom/campaign')}
      />
      {combatResume ? (
        <FantasyPanel style={styles.hint}>
          <Body muted>Combat {combatResume.toLowerCase()} en cours.</Body>
          <Button
            label="Reprendre le combat"
            onPress={() => combatResumeHref && router.push(combatResumeHref)}
            disabled={busy || !combatResumeHref}
            compact
          />
        </FantasyPanel>
      ) : null}
      {kingdom.gold === 0 && !kingdom.combat.active ? (
        <Body muted>L&apos;or vient des quêtes réelles (missions, sport, proches…).</Body>
      ) : null}
      {msg ? <Body muted>{msg}</Body> : null}
      <View style={{ marginTop: spacing.sm }}>
        <SecondaryLink label="Rafraîchir le royaume" onPress={() => void load()} />
      </View>
    </TabScrollView>
  );
}