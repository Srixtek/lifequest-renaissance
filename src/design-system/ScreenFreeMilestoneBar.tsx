import { Text, View } from 'react-native';
import { SCREEN_FREE_MILESTONE_MINUTES } from '@/src/domain/models/challengeSession';
import { spacing, typography, useThemedStyles } from './theme';
import { ProgressBar } from './ProgressBar';

function formatMilestone(min: number): string {
  if (min < 60) return `${min} min`;
  const h = min / 60;
  return Number.isInteger(h) ? `${h} h` : `${h.toFixed(1)} h`;
}

type Props = {
  elapsedSec: number;
  accessibilityLabel?: string;
};

/** Barre de paliers chrono sans écran (session libre). */
export function ScreenFreeMilestoneBar({ elapsedSec, accessibilityLabel }: Props) {
  const min = Math.floor(elapsedSec / 60);
  const reached = SCREEN_FREE_MILESTONE_MINUTES.filter((m) => min >= m);
  const next = SCREEN_FREE_MILESTONE_MINUTES.find((m) => min < m) ?? null;
  const progress = next != null ? Math.min(1, min / next) : 1;

  const styles = useThemedStyles((colors) => ({
    wrap: { marginTop: spacing.sm },
    row: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs, marginTop: spacing.xs },
    chip: {
      borderRadius: 8,
      borderWidth: 1,
      paddingVertical: 4,
      paddingHorizontal: 8,
      minHeight: 32,
      justifyContent: 'center',
    },
    chipHit: { borderColor: colors.success, backgroundColor: colors.bgElevated },
    chipIdle: { borderColor: colors.line, backgroundColor: colors.card },
    chipText: { ...typography.caption, fontWeight: '700' },
    chipTextHit: { color: colors.success },
    chipTextIdle: { color: colors.muted },
    caption: { ...typography.caption, color: colors.muted, marginTop: spacing.xs },
  }));

  return (
    <View style={styles.wrap} accessibilityRole="progressbar" accessibilityLabel={accessibilityLabel ?? 'Paliers sans écran'}>
      <Text style={styles.caption}>Paliers session libre</Text>
      <View style={styles.row}>
        {SCREEN_FREE_MILESTONE_MINUTES.map((m) => {
          const hit = reached.includes(m);
          return (
            <View key={m} style={[styles.chip, hit ? styles.chipHit : styles.chipIdle]} accessibilityState={{ checked: hit }}>
              <Text style={[styles.chipText, hit ? styles.chipTextHit : styles.chipTextIdle]}>{formatMilestone(m)}</Text>
            </View>
          );
        })}
      </View>
      {next != null ? (
        <>
          <ProgressBar progress={progress} label={`Prochain : ${formatMilestone(next)}`} />
          <Text style={styles.caption}>
            {formatMilestone(Math.ceil(Math.max(0, next * 60 - elapsedSec) / 60))} restantes
          </Text>
        </>
      ) : (
        <Text style={styles.caption}>Tous les paliers jusqu&apos;à 8 h atteints.</Text>
      )}
    </View>
  );
}