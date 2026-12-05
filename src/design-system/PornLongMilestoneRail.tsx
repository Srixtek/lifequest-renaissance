import { Text, View } from 'react-native';
import { PORN_RECORD_BONUS, formatDuration } from '@/src/domain/rules/pornMain';
import { spacing, typography, useThemedStyles } from './theme';

const DISPLAY_MINUTES = [1440, 2880, 4320, 10080];

/** Repères longue durée (présentation) — barèmes or inchangés (11E). */
export function PornLongMilestoneRail({ elapsedSec }: { elapsedSec: number }) {
  const styles = useThemedStyles((colors) => ({
    wrap: { marginTop: spacing.sm },
    title: { ...typography.label, color: colors.muted, marginBottom: spacing.xs },
    row: { flexDirection: 'row' as const, flexWrap: 'wrap' as const, gap: spacing.xs },
    chip: {
      paddingVertical: 6,
      paddingHorizontal: 10,
      borderRadius: 10,
      borderWidth: 1,
    },
    chipDone: { borderColor: colors.success, backgroundColor: colors.mist },
    chipNext: { borderColor: colors.goldDim, backgroundColor: colors.cardHighlight },
    chipPending: { borderColor: colors.line, backgroundColor: colors.bgElevated },
    chipText: { ...typography.caption, color: colors.ink, fontWeight: '600' as const },
    hint: { ...typography.caption, color: colors.muted, marginTop: spacing.xs },
  }));

  const thresholds = PORN_RECORD_BONUS.filter((t) => DISPLAY_MINUTES.includes(t.minutes));
  const safe = Math.max(0, Math.floor(elapsedSec));
  const nextMinutes = thresholds.find((t) => safe < t.minutes * 60)?.minutes ?? null;

  return (
    <View style={styles.wrap} accessibilityRole="summary">
      <Text style={styles.title}>Repères longue durée</Text>
      <View style={styles.row}>
        {thresholds.map((t) => {
          const need = t.minutes * 60;
          const done = safe >= need;
          const isNext = !done && t.minutes === nextMinutes;
          return (
            <View
              key={t.minutes}
              style={[styles.chip, done ? styles.chipDone : isNext ? styles.chipNext : styles.chipPending]}
            >
              <Text style={styles.chipText}>{formatDuration(need)}</Text>
            </View>
          );
        })}
      </View>
      <Text style={styles.hint}>
        En cours : {formatDuration(safe)} — les repères sont indicatifs (j + h, pas des centaines d&apos;heures).
      </Text>
    </View>
  );
}