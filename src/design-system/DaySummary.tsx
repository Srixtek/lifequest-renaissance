import { Text, View } from 'react-native';
import { spacing, typography, useThemedStyles } from './theme';

type Props = {
  localDate: string;
  entryCount: number;
  subtitle?: string;
};

/** Résumé compact d’une journée (journal, bilan). */
export function DaySummary({ localDate, entryCount, subtitle }: Props) {
  const styles = useThemedStyles((colors) => ({
    wrap: {
      paddingVertical: spacing.xs,
      paddingHorizontal: spacing.sm,
      borderRadius: 10,
      borderWidth: 1,
      borderColor: colors.line,
      marginBottom: spacing.sm,
    },
    title: { ...typography.subtitle, color: colors.ink },
    meta: { ...typography.caption, color: colors.muted, marginTop: 2 },
  }));
  return (
    <View style={styles.wrap}>
      <Text style={styles.title}>{localDate}</Text>
      <Text style={styles.meta}>
        {entryCount} événement{entryCount > 1 ? 's' : ''}
        {subtitle ? ` · ${subtitle}` : ''}
      </Text>
    </View>
  );
}