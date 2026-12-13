import { Text, View } from 'react-native';
import { spacing, typography, useThemedStyles } from '../../theme';
import { useMasterpieceSemanticTokens } from '../semanticTokens';

const ITEMS = [
  { key: 'activity', label: 'Activité' },
  { key: 'today', label: "Aujourd'hui" },
  { key: 'future', label: 'À venir' },
] as const;

export function CalendarLegend() {
  const semantic = useMasterpieceSemanticTokens();
  const styles = useThemedStyles(() => ({
    row: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginTop: spacing.xs },
    item: { flexDirection: 'row', alignItems: 'center', gap: 6 },
    swatch: { width: 10, height: 10, borderRadius: 5 },
    label: { ...typography.caption, color: semantic.text.secondary },
  }));

  return (
    <View style={styles.row} accessibilityRole="text">
      {ITEMS.map((it) => (
        <View key={it.key} style={styles.item}>
          <View
            style={[
              styles.swatch,
              {
                backgroundColor:
                  it.key === 'activity'
                    ? semantic.accent.reward
                    : it.key === 'today'
                      ? semantic.feedback.success
                      : semantic.border.subtle,
              },
            ]}
          />
          <Text style={styles.label}>{it.label}</Text>
        </View>
      ))}
    </View>
  );
}