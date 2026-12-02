import { Text, View } from 'react-native';
import { Body, Button } from './ui';
import { spacing, typography, useColors, useThemedStyles } from './theme';
import { ChronoPanelShell } from './ChronoPanelShell';
import { ProgressBar } from './ProgressBar';
import { AbstinenceMilestoneRail } from './AbstinenceMilestoneRail';
import { AbstinenceTierRing } from './AbstinenceTierRing';
import {
  milestoneRailNodes,
  milestoneRailNodesFromClaimedSteps,
  chipsToFallbackRail,
  type MilestoneRailNode,
} from '../domain/rules/abstinenceMilestone';
import {
  compactTierTimeline,
  formatDuration as formatVapeDuration,
  stepLabel as vapeStepLabel,
  stepsReached,
} from '../domain/rules/vapeMain';
import {
  formatDuration as formatAlcoholDuration,
  milestoneRailNodesForAlcoholFromClaims,
  stepLabel as alcoholStepLabel,
  tiersReached,
} from '../domain/rules/alcoholMain';

export type AbstinenceChronoKind = 'vape' | 'porn' | 'alcohol';

const COPY: Record<
  AbstinenceChronoKind,
  { activeKicker: string; idleKicker: string; elapsedA11y: string }
> = {
  vape: {
    activeKicker: 'Sans vapoter depuis',
    idleKicker: 'Sans vapoter',
    elapsedA11y: 'Temps sans vapoter',
  },
  porn: {
    activeKicker: 'Sans pornographie depuis',
    idleKicker: 'Sans pornographie',
    elapsedA11y: 'Temps sans consommation',
  },
  alcohol: {
    activeKicker: 'Sans boire depuis',
    idleKicker: 'Abstinence volontaire',
    elapsedA11y: 'Temps sans alcool',
  },
};

export function AbstinenceChronoPanel({
  kind,
  active,
  timerHms,
  elapsedSec,
  recordShown,
  recordDefinitive,
  clockAnomaly,
  next,
  stepGold,
  stepsPending,
  creditableNow,
  onStart,
  busy,
  msg,
  startLabel = 'Démarrer',
  onMilestonePress,
  claimedByStep,
  onClaimAll,
}: {
  kind: AbstinenceChronoKind;
  active: boolean;
  timerHms: string;
  elapsedSec: number;
  recordShown: number;
  recordDefinitive: number;
  clockAnomaly: boolean;
  next: { label: string; remainingSec: number; progress: number } | null;
  stepGold: number;
  stepsPending: number;
  creditableNow: number;
  onStart: () => void;
  busy: boolean;
  msg: string | null;
  startLabel?: string;
  onMilestonePress?: (step: number) => void;
  /** Paliers déjà validés en base (`granted_gold` par step). */
  claimedByStep?: ReadonlyMap<number, number>;
  onClaimAll?: () => void;
}) {
  const colors = useColors();
  const styles = useThemedStyles((c) => ({
    kicker: { ...typography.label, color: colors.muted, textAlign: 'center' },
    timer: { ...typography.timer, color: colors.ember, textAlign: 'center', marginVertical: spacing.sm },
    recordRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginTop: spacing.md,
      paddingTop: spacing.sm,
      borderTopWidth: 1,
      borderTopColor: colors.line,
    },
    recordLabel: { ...typography.caption, color: colors.muted },
    recordValue: { ...typography.subtitle, color: colors.gold },
    recordLive: { ...typography.caption, color: colors.success, marginTop: 2 },
    nextRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, marginTop: spacing.sm },
    nextMeta: { flex: 1 },
    warn: { ...typography.caption, color: colors.warn, marginTop: spacing.sm },
    msg: { ...typography.body, color: colors.ember, marginTop: spacing.sm },
    rowTop: { marginTop: spacing.sm, gap: spacing.sm },
    claimAll: { marginTop: spacing.sm },
  }));

  const labels = COPY[kind];
  const formatDuration = kind === 'alcohol' ? formatAlcoholDuration : formatVapeDuration;
  let railNodes: MilestoneRailNode[] = [];
  if (active && !clockAnomaly) {
    if (claimedByStep && claimedByStep.size > 0) {
      if (kind === 'alcohol') {
        railNodes = milestoneRailNodesForAlcoholFromClaims(elapsedSec, claimedByStep);
      } else {
        railNodes = milestoneRailNodesFromClaimedSteps(stepsReached(elapsedSec), claimedByStep, {
          label: vapeStepLabel,
        });
      }
    } else if (kind === 'alcohol') {
      const reached = tiersReached(elapsedSec);
      railNodes = milestoneRailNodesFromClaimedSteps(reached, new Map(), { label: alcoholStepLabel });
    } else if (stepsPending > 0) {
      railNodes = milestoneRailNodes(elapsedSec, stepsPending);
    } else {
      railNodes = chipsToFallbackRail(compactTierTimeline(elapsedSec));
    }
  }

  const panelTitle =
    kind === 'vape' ? 'Chrono vape' : kind === 'porn' ? 'Chrono pornographie' : 'Chrono abstinence alcool';
  const panelIntro = 'Compte le temps réel — paliers or selon plafonds quotidiens.';

  return (
    <ChronoPanelShell title={panelTitle} intro={panelIntro} accent msg={msg}>
      {active ? (
        <>
          <Text style={styles.kicker}>{labels.activeKicker}</Text>
          <Text style={styles.timer} accessibilityLabel={`${labels.elapsedA11y} : ${formatDuration(elapsedSec)}`}>
            {timerHms}
          </Text>
          <View style={styles.recordRow}>
            <Text style={styles.recordLabel}>Record</Text>
            <View style={{ flexDirection: 'row', alignItems: 'baseline', flexWrap: 'wrap' }}>
              <Text style={styles.recordValue}>{recordShown > 0 ? formatDuration(recordShown) : '—'}</Text>
              {recordShown > recordDefinitive && recordDefinitive > 0 ? (
                <Text style={styles.recordLive}> · en cours</Text>
              ) : null}
            </View>
          </View>
          {next && !clockAnomaly ? (
            <View style={styles.nextRow}>
              <AbstinenceTierRing progress={next.progress} label={`Palier ${next.label}`} />
              <View style={styles.nextMeta}>
                <ProgressBar progress={next.progress} label={`Prochain : ${next.label}`} />
                <Text style={{ ...typography.caption, color: colors.muted }} numberOfLines={2}>
                  {formatDuration(next.remainingSec)} restantes
                  {creditableNow > 0 ? ` · +${creditableNow} or dispo` : ' · plafond or atteint'}
                </Text>
              </View>
            </View>
          ) : null}
          {railNodes.length > 0 ? (
            <AbstinenceMilestoneRail
              nodes={railNodes}
              stepGold={stepGold}
              onStepPress={
                onMilestonePress
                  ? (step, state) => {
                      if (state === 'reached_unconfirmed') onMilestonePress(step);
                    }
                  : undefined
              }
            />
          ) : null}
          {stepsPending > 0 && onClaimAll ? (
            <View style={styles.claimAll}>
              <Button
                label="Tout récupérer"
                variant="secondary"
                onPress={onClaimAll}
                disabled={busy}
              />
            </View>
          ) : null}
          {clockAnomaly ? (
            <Text style={styles.warn}>Horloge incohérente : annule ce chrono ou corrige l'heure du téléphone.</Text>
          ) : (
            <Body muted>Le chrono continue en arrière-plan.</Body>
          )}
        </>
      ) : (
        <>
          <Text style={styles.kicker}>{labels.idleKicker}</Text>
          <Body muted>Pas de chrono actif.</Body>
          <View style={styles.rowTop}>
            <Button label={startLabel} onPress={onStart} disabled={busy} />
          </View>
        </>
      )}
    </ChronoPanelShell>
  );
}