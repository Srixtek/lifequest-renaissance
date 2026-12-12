import { Text, View } from 'react-native';
import type { HabitCategoryId } from '../../domain/models/types';
import type { CampChronoProjection } from '../../domain/services/campChronoProjection';
import { HabitCategoryIcon } from '../HabitCategoryIcon';
import { AbstinenceMilestoneRail } from '../AbstinenceMilestoneRail';
import { spacing, typography, useThemedStyles } from '../theme';
import { Body, Button } from '../ui';
import { useMasterpieceSemanticTokens } from './semanticTokens';
import { MasterpieceCard } from './MasterpieceCard';
import { MasterpieceChronoProgressRing } from './MasterpieceChronoProgressRing';
import { formatDuration as formatAlcoholDuration } from '../../domain/rules/alcoholMain';
import { formatDuration as formatVapeDuration } from '../../domain/rules/vapeMain';

type Props = {
  testID: string;
  label: string;
  category: HabitCategoryId;
  tickLabel: string;
  timeFormat: 'vape' | 'alcohol';
  active: boolean;
  pendingClaims: number;
  projection: CampChronoProjection | null;
  busy: boolean;
  msg: string | null;
  enteringDelayMs?: number;
  onStart: () => void;
  onTerminate: () => void;
  onClaim: () => void;
  onCancel: () => void;
};

export function MasterpieceCampChronoCard({
  testID,
  label,
  category,
  tickLabel,
  timeFormat,
  active,
  pendingClaims,
  projection,
  busy,
  msg,
  enteringDelayMs = 0,
  onStart,
  onTerminate,
  onClaim,
  onCancel,
}: Props) {
  const semantic = useMasterpieceSemanticTokens();
  const formatDuration = timeFormat === 'alcohol' ? formatAlcoholDuration : formatVapeDuration;
  const styles = useThemedStyles(() => ({
    header: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm },
    iconWrap: {
      width: 40,
      height: 40,
      borderRadius: 12,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: semantic.surface.inset,
      borderWidth: 1,
      borderColor: semantic.border.subtle,
    },
    main: { flex: 1, minWidth: 0 },
    kicker: { ...typography.caption, color: semantic.text.secondary, fontSize: 11 },
    timer: {
      ...typography.subtitle,
      color: semantic.text.primary,
      fontWeight: '800',
      fontSize: 20,
      marginTop: 2,
      fontVariant: ['tabular-nums'],
    },
    metaRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.md,
      marginTop: spacing.sm,
    },
    nextCol: { flex: 1, minWidth: 0 },
    nextLabel: { ...typography.caption, color: semantic.text.secondary, fontSize: 11 },
    actions: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs, marginTop: spacing.sm },
    msg: { ...typography.caption, color: semantic.feedback.warning, marginTop: spacing.xs },
  }));

  const displayTimer = projection?.timerLabel ?? tickLabel;

  return (
    <MasterpieceCard enteringDelayMs={enteringDelayMs}>
      <View testID={testID}>
        <View style={styles.header}>
          <View style={styles.iconWrap}>
            <HabitCategoryIcon categoryId={category} size={22} />
          </View>
          <View style={styles.main}>
            <Text style={styles.kicker}>{label}</Text>
            <Text style={styles.timer} accessibilityLabel={`Durée ${displayTimer}`}>
              {displayTimer}
            </Text>
            {pendingClaims > 0 ? (
              <Body muted>
                {pendingClaims} palier{pendingClaims > 1 ? 's' : ''} à récupérer
              </Body>
            ) : !active ? (
              <Body muted>Prêt à démarrer depuis l&apos;accueil</Body>
            ) : null}
          </View>
        </View>

        {active && projection?.next ? (
          <View style={styles.metaRow}>
            <MasterpieceChronoProgressRing
              progress={projection.next.progress}
              caption={`Palier ${projection.next.label}`}
            />
            <View style={styles.nextCol}>
              <Text style={styles.nextLabel} numberOfLines={2}>
                Prochain palier · {formatDuration(projection.next.remainingSec)} restantes
              </Text>
            </View>
          </View>
        ) : null}

        {active && projection && projection.railNodes.length > 0 ? (
          <AbstinenceMilestoneRail nodes={projection.railNodes} stepGold={0} />
        ) : null}

        <View style={styles.actions}>
          {!active ? (
            <Button label="Démarrer" compact onPress={onStart} disabled={busy} />
          ) : null}
          {active ? <Button label="Terminer" compact onPress={onTerminate} disabled={busy} /> : null}
          {pendingClaims > 0 ? (
            <Button label="Récupérer points" compact onPress={onClaim} disabled={busy} />
          ) : null}
          {active ? (
            <Button label="Annuler" compact variant="ghost" onPress={onCancel} disabled={busy} />
          ) : null}
        </View>
        {msg ? <Text style={styles.msg}>{msg}</Text> : null}
      </View>
    </MasterpieceCard>
  );
}