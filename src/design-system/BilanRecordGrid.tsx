import { Text, View, useWindowDimensions } from 'react-native';
import { Body } from './ui';
import { spacing, typography, useThemedStyles } from './theme';
import type { BilanRecordLine } from '../domain/services/bilanAdvancedService';

export function BilanRecordGrid({
  records,
  categoryLabel,
}: {
  records: BilanRecordLine[];
  categoryLabel?: string | null;
}) {
  const { width } = useWindowDimensions();
  const minCard = 132;
  const columns = width >= 400 ? 3 : width >= 320 ? 2 : 1;
  const styles = useThemedStyles((c) => ({
    grid: {
      flexDirection: 'row' as const,
      flexWrap: 'wrap' as const,
      gap: spacing.sm,
      marginTop: spacing.xs,
    },
    card: {
      flexBasis: columns === 3 ? '31%' : columns === 2 ? '47%' : '100%',
      flexGrow: 1,
      minWidth: minCard,
      padding: spacing.xs,
      paddingHorizontal: spacing.sm,
      borderRadius: 10,
      borderWidth: 1,
      borderColor: c.line,
      backgroundColor: c.cardHighlight,
    },
    label: { ...typography.caption, color: c.muted },
    value: { ...typography.subtitle, color: c.ink, marginTop: 4 },
    scope: { ...typography.caption, color: c.muted, marginTop: 2 },
    cat: { ...typography.caption, color: c.gold, marginBottom: spacing.xs },
  }));

  if (records.length === 0) return <Body muted>Aucun record sur cette période.</Body>;

  return (
    <View>
      {categoryLabel ? <Text style={styles.cat}>{categoryLabel}</Text> : null}
      <View style={styles.grid}>
        {records.map((r) => (
          <View key={`${r.scope}-${r.label}`} style={styles.card} accessibilityRole="text">
            <Text style={styles.label}>{r.label}</Text>
            <Text style={styles.value}>{r.value}</Text>
            <Text style={styles.scope}>{r.scope === 'historique' ? 'Historique' : 'Période'}</Text>
          </View>
        ))}
      </View>
    </View>
  );
}