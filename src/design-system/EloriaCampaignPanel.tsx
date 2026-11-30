import React, { useMemo, useState } from 'react';
import { StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { CampaignRegionPathArt } from './art/CampaignRegionPathArt';
import type { getKingdomView } from '../domain/services/kingdomService';
import { enemyDisplayName } from '../domain/combat/combatEngine';
import { ELORIA_CAMPAIGN_MAX_STAGE } from '../data/content/eloriaCampaign';
import { Button, Body } from './ui';
import { FantasyPanel } from './FantasyPanel';
import { spacing, typography, useThemedStyles } from './theme';
import type { EnemyId } from '../data/content/kingdom';
import { regionIdForCampaignFight } from '../domain/rules/campaignRegion';

type CampaignView = NonNullable<Awaited<ReturnType<typeof getKingdomView>>['campaign']>;

type Props = {
  campaign: CampaignView;
  busy: boolean;
  combatOpen: boolean;
  onStartStage: (stageId: string) => void;
  onResume: () => void;
};

function statusLabel(status: string): string {
  switch (status) {
    case 'cleared':
      return 'OK';
    case 'unlocked':
      return '>>';
    default:
      return '--';
  }
}

export function EloriaCampaignPanel({ campaign, busy, combatOpen, onStartStage, onResume }: Props) {
  const { width } = useWindowDimensions();
  const styles = useThemedStyles((colors) => ({
    panel: { gap: spacing.sm },
    title: { ...typography.title, color: colors.gold },
    trophy: { color: colors.emerald, fontSize: 13 },
    nextFoe: { color: colors.mist, fontSize: 13, marginBottom: spacing.xs },
    regions: { gap: spacing.xs, marginTop: spacing.sm },
    regionHead: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      paddingVertical: spacing.xs,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: colors.line,
    },
    regionTitle: { color: colors.ink, fontWeight: '700', fontSize: 13, flex: 1 },
    regionMeta: { color: colors.muted, fontSize: 11 },
    steps: { gap: spacing.xs, marginLeft: spacing.xs },
    step: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.xs,
      paddingVertical: spacing.xs,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: colors.line,
    },
    stepDone: { opacity: 0.85 },
    stepOpen: { backgroundColor: 'rgba(46, 90, 78, 0.15)' },
    stepBoss: { borderLeftWidth: 2, borderLeftColor: colors.warn, paddingLeft: spacing.xs },
    stepNum: { width: 36, color: colors.muted, fontWeight: '600' },
    stepName: { flex: 1, color: colors.ink, fontSize: 13 },
    lockedHint: { color: colors.muted, fontSize: 12, width: 72, textAlign: 'right' },
  }));

  const defaultRegion = regionIdForCampaignFight(
    campaign.regions,
    campaign.stages,
    campaign.activeStageId,
    campaign.highestUnlocked,
  );
  const [openRegion, setOpenRegion] = useState(defaultRegion);

  const stagesByRegion = useMemo(() => {
    const map = new Map<string, typeof campaign.stages>();
    for (const r of campaign.regions) {
      map.set(
        r.id,
        campaign.stages.filter((s) => s.number >= r.stageStart && s.number <= r.stageEnd),
      );
    }
    return map;
  }, [campaign.regions, campaign.stages]);

  const nextStage =
    campaign.stages.find((s) => s.status === 'unlocked') ??
  campaign.stages.find((s) => s.status === 'cleared' && s.number === campaign.highestUnlocked);

  return (
    <FantasyPanel style={styles.panel}>
      <Text style={styles.title}>Les Cent Épreuves d&apos;Eloria</Text>
      <Body muted>
        {campaign.zoneName} — palier {campaign.highestUnlocked}/{ELORIA_CAMPAIGN_MAX_STAGE}
      </Body>
      {campaign.hasCampaignTrophy ? (
        <Text style={styles.trophy}>Emblème de la Forêt des Brumes obtenu.</Text>
      ) : null}
      {campaign.activeStageId && !combatOpen ? (
        <Button label="Reprendre le combat" onPress={onResume} disabled={busy} compact />
      ) : null}
      {nextStage ? (
        <Text style={styles.nextFoe}>
          Prochain : {nextStage.number}. {nextStage.name} — {enemyDisplayName(nextStage.enemyId as EnemyId)}
        </Text>
      ) : null}
      <CampaignRegionPathArt
        width={Math.max(280, width - 48)}
        regions={campaign.regions.map((r, index) => ({
          id: r.id,
          index,
          unlocked: r.unlocked,
          cleared: r.cleared,
          current:
            campaign.highestUnlocked >= r.stageStart && campaign.highestUnlocked <= r.stageEnd,
        }))}
      />
      <View style={styles.regions}>
        {campaign.regions.map((r) => {
          const stages = stagesByRegion.get(r.id) ?? [];
          const open = openRegion === r.id;
          return (
            <View key={r.id}>
              <View style={styles.regionHead}>
                <Text style={styles.regionTitle} numberOfLines={1}>
                  {r.unlocked ? r.name : `${r.name} (verrouillée)`}
                </Text>
                <Button
                  label={open ? 'Réduire' : 'Voir'}
                  variant="ghost"
                  compact
                  disabled={!r.unlocked}
                  onPress={() => setOpenRegion(open ? '' : r.id)}
                />
              </View>
              {open && r.unlocked ? (
                <View style={styles.steps}>
                  {stages.map((s) => (
                    <View
                      key={s.stageId}
                      style={[
                        styles.step,
                        s.status === 'cleared' && styles.stepDone,
                        s.status === 'unlocked' && styles.stepOpen,
                        s.isBoss && styles.stepBoss,
                      ]}
                    >
                      <Text style={styles.stepNum}>
                        {statusLabel(s.status)} {s.number}
                      </Text>
                      <Text style={styles.stepName} numberOfLines={1}>
                        {s.name}
                      </Text>
                      {s.status !== 'locked' ? (
                        <Button
                          label={s.status === 'cleared' ? 'Rejouer' : 'Combattre'}
                          variant={s.isBoss ? 'primary' : 'secondary'}
                          compact
                          disabled={busy || (campaign.activeStageId != null && !combatOpen)}
                          onPress={() => onStartStage(s.stageId)}
                        />
                      ) : (
                        <Text style={styles.lockedHint}>Verrouillé</Text>
                      )}
                    </View>
                  ))}
                </View>
              ) : null}
              {!open ? (
                <Text style={styles.regionMeta}>
                  Paliers {r.stageStart}–{r.stageEnd}
                  {r.cleared ? ' · terminée' : r.unlocked ? ' · en cours' : ''}
                </Text>
              ) : null}
            </View>
          );
        })}
      </View>
    </FantasyPanel>
  );
}