import { Text, View, type StyleProp, type ViewStyle } from 'react-native';
import type { HabitCategoryId } from '../../domain/models/types';
import type { CampChronoProjection } from '../../domain/services/campChronoProjection';
import { HABIT_CATEGORY_BY_ID } from '../../data/content/habitCategories';
import { HabitCategoryIcon } from '../HabitCategoryIcon';
import { AbstinenceMilestoneRail } from '../AbstinenceMilestoneRail';
import { spacing, typography, useThemedStyles } from '../theme';
import { Body, Button } from '../ui';
import { useMasterpieceSemanticTokens } from './semanticTokens';
import { MasterpieceCard } from './MasterpieceCard';
import { MasterpieceChronoProgressRing } from './MasterpieceChronoProgressRing';
import { MasterpieceChronoDial, tierCapDurationSec } from './MasterpieceChronoDial';
import { useMasterpieceDaVariant } from './da/MasterpieceDaContext';
import { mixToward } from './nocturne/hautesTerresSemantic';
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
  cardStyle?: StyleProp<ViewStyle>;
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
  cardStyle,
  onStart,
  onTerminate,
  onClaim,
  onCancel,
}: Props) {
  const semantic = useMasterpieceSemanticTokens();
  const daVariant = useMasterpieceDaVariant();
  const nocturne = daVariant === 'nocturne';
  const categoryColor = HABIT_CATEGORY_BY_ID[category]?.color ?? semantic.accent.interactive;
  const formatDuration = timeFormat === 'alcohol' ? formatAlcoholDuration : formatVapeDuration;
  const styles = useThemedStyles(() => ({
    header: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm },
    headerNocturne: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 6,
    },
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
    iconWrapNocturne: {
      width: 36,
      height: 36,
      borderRadius: 12,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: mixToward(categoryColor, '#ffffff', 0.11),
    },
    main: { flex: 1, minWidth: 0 },
    kicker: { ...typography.caption, color: semantic.text.secondary, fontSize: 11 },
    inkTitle: { ...typography.subtitle, color: categoryColor, fontWeight: '700', fontSize: 15 },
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
    actionsNocturne: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs, marginTop: spacing.xs },
    msg: { ...typography.caption, color: semantic.feedback.warning, marginTop: spacing.xs },
    pending: { ...typography.caption, color: semantic.text.secondary, marginTop: 4, textAlign: 'center' },
  }));

  const displayTimer = projection?.timerLabel ?? tickLabel;
  const dialProgress =
    active && projection?.next ? projection.next.progress : active && projection ? 0 : 0;
  const capLabel =
    active && projection?.next
      ? (() => {
          const sec = tierCapDurationSec(projection.next);
          if (sec >= 86400) return 'Cap 24 h';
          return sec > 0 ? `Cap ${formatDuration(sec)}` : `Palier ${projection.next.label}`;
        })()
      : '';

  const nocturneCardTint: ViewStyle | undefined = nocturne
    ? {
        backgroundColor: mixToward(semantic.surface.card, categoryColor, 0.11),
        paddingVertical: 13,
        paddingHorizontal: 10,
      }
    : undefined;

  return (
    <MasterpieceCard enteringDelayMs={enteringDelayMs} style={[nocturneCardTint, cardStyle]}>
      <View testID={testID}>
        {nocturne ? (
          <>
            <View style={styles.headerNocturne}>
              <View style={styles.iconWrapNocturne}>
                <HabitCategoryIcon categoryId={category} size={18} color={categoryColor} />
              </View>
              <Text style={styles.inkTitle} numberOfLines={1}>
                {label}
              </Text>
            </View>
            {active && projection ? (
              <MasterpieceChronoDial
                progress={dialProgress}
                timerLabel={displayTimer}
                capLabel={capLabel}
                accentColor={categoryColor}
              />
            ) : (
              <Text style={[styles.timer, { textAlign: 'center', marginVertical: spacing.sm }]}>
                {displayTimer}
              </Text>
            )}
            {pendingClaims > 0 ? (
              <Text style={styles.pending}>
                {pendingClaims} palier{pendingClaims > 1 ? 's' : ''} à récupérer
              </Text>
            ) : !active ? (
              <Text style={[styles.pending, { marginBottom: spacing.xs }]}>Prêt à démarrer</Text>
            ) : null}
          </>
        ) : (
          <>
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
          </>
        )}

        {!nocturne && active && projection && projection.railNodes.length > 0 ? (
          <AbstinenceMilestoneRail nodes={projection.railNodes} stepGold={0} />
        ) : null}

        <View style={nocturne ? styles.actionsNocturne : styles.actions}>
          {!active ? (
            <Button label="Démarrer" compact onPress={onStart} disabled={busy} />
          ) : null}
          {active ? (
            <Button
              label="Terminer"
              compact
              variant={nocturne ? 'secondary' : 'primary'}
              onPress={onTerminate}
              disabled={busy}
            />
          ) : null}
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