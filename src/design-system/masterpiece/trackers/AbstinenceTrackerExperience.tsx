import { Text, View } from 'react-native';
import { Flame } from 'lucide-react-native';
import type { MilestoneRailNode } from '../../../domain/rules/abstinenceMilestone';
import { spacing, typography, useThemedStyles } from '../../theme';
import { Body, Button } from '../../ui';
import { useMasterpieceSemanticTokens } from '../semanticTokens';
import { TrackerHero } from './TrackerHero';
import { TrackerTimerRing } from './TrackerTimerRing';
import { TrackerMilestoneRail } from './TrackerMilestoneRail';
import { TrackerRecordCard } from './TrackerRecordCard';
import { TrackerPrimaryAction } from './TrackerPrimaryAction';

type Props = {
  testID: string;
  kicker: string;
  idleTitle: string;
  timerHms: string;
  active: boolean;
  progress: number;
  nextPalierLabel?: string;
  remainingLabel?: string;
  recordShown: number;
  recordDefinitive: number;
  recordFormatted: string;
  stepsPending: number;
  creditableNow: number;
  clockAnomaly: boolean;
  railNodes: MilestoneRailNode[];
  busy: boolean;
  msg: string | null;
  onStart: () => void;
  onClaimAll?: () => void;
  onMilestonePress?: (step: number) => void;
  primaryActions: Array<{ id: string; label: string; variant?: 'primary' | 'secondary' | 'neutral' | 'ghost'; onPress: () => void }>;
};

export function AbstinenceTrackerExperience({
  testID,
  kicker,
  idleTitle,
  timerHms,
  active,
  progress,
  nextPalierLabel,
  remainingLabel,
  recordShown,
  recordDefinitive,
  recordFormatted,
  stepsPending,
  creditableNow,
  clockAnomaly,
  railNodes,
  busy,
  msg,
  onStart,
  onClaimAll,
  onMilestonePress,
  primaryActions,
}: Props) {
  const semantic = useMasterpieceSemanticTokens();
  const styles = useThemedStyles(() => ({
    msg: { ...typography.caption, color: semantic.feedback.warning, marginTop: spacing.sm },
    claimHint: { marginTop: spacing.xs },
  }));

  return (
    <View testID={testID}>
      <TrackerHero kicker={kicker} icon={Flame} testID={`${testID}-hero`}>
        {active ? (
          <TrackerTimerRing
            testID={`${testID}-timer`}
            timerLabel={timerHms}
            progress={progress}
            caption={
              nextPalierLabel && remainingLabel
                ? `Palier ${nextPalierLabel} · ${remainingLabel} restantes`
                : undefined
            }
          />
        ) : (
          <Text style={{ ...typography.subtitle, textAlign: 'center', color: semantic.text.primary, marginVertical: spacing.md }}>
            {idleTitle}
          </Text>
        )}
        <TrackerRecordCard
          testID={`${testID}-record`}
          label="Record personnel"
          value={recordShown > 0 ? recordFormatted : '—'}
          live={recordShown > recordDefinitive && recordDefinitive > 0}
        />
        {active && !clockAnomaly ? (
          <TrackerMilestoneRail
            nodes={railNodes}
            onStepPress={
              onMilestonePress
                ? (step, state) => {
                    if (state === 'reached_unconfirmed') onMilestonePress(step);
                  }
                : undefined
            }
          />
        ) : null}
        {stepsPending > 0 ? (
          <View style={styles.claimHint}>
            <Body muted>
              {stepsPending} palier{stepsPending > 1 ? 's' : ''} à récupérer
              {creditableNow > 0 ? ` · +${creditableNow} pts dispo` : ' · plafond atteint'}
            </Body>
            {onClaimAll ? (
              <View style={{ marginTop: spacing.xs }}>
                <Button label="Récupérer les paliers" variant="secondary" onPress={onClaimAll} disabled={busy} />
              </View>
            ) : null}
          </View>
        ) : null}
        {!active ? (
          <TrackerPrimaryAction
            testID={`${testID}-start`}
            actions={[{ id: 'start', label: 'Démarrer le chrono', onPress: onStart, disabled: busy }]}
          />
        ) : (
          <TrackerPrimaryAction testID={`${testID}-actions`} actions={primaryActions.map((a) => ({ ...a, disabled: busy }))} />
        )}
        {clockAnomaly ? (
          <Text style={styles.msg}>Horloge incohérente : annule ce chrono ou corrige l&apos;heure du téléphone.</Text>
        ) : null}
        {msg ? <Text style={styles.msg}>{msg}</Text> : null}
      </TrackerHero>
    </View>
  );
}