import { Pressable, Text, View } from 'react-native';
import { spacing, typography, useThemedStyles } from '../../theme';
import { useMasterpieceSemanticTokens } from '../semanticTokens';

export type TrackerDayVisual = 'zero' | 'drinks' | 'unknown' | 'future' | 'today';

export type TrackerCalendarDay = {
  label: string;
  visual: TrackerDayVisual;
  accessibilityLabel: string;
};

type Props = {
  days: TrackerCalendarDay[];
  title?: string;
  onDayPress?: (index: number) => void;
  testID?: string;
};

export function TrackerCalendarPreview({ days, title = 'Semaine', onDayPress, testID }: Props) {
  const semantic = useMasterpieceSemanticTokens();
  const styles = useThemedStyles(() => ({
    title: { ...typography.caption, color: semantic.text.secondary, marginBottom: spacing.xs },
    row: { flexDirection: 'row', justifyContent: 'space-between', gap: 4 },
    cell: {
      flex: 1,
      alignItems: 'center',
      paddingVertical: spacing.xs,
      borderRadius: 8,
      borderWidth: 1,
      minHeight: 44,
      justifyContent: 'center',
    },
    label: { ...typography.caption, fontSize: 10, fontWeight: '700' },
  }));

  const fill = (v: TrackerDayVisual) => {
    if (v === 'zero') return { borderColor: semantic.feedback.success, backgroundColor: semantic.surface.inset };
    if (v === 'drinks') return { borderColor: semantic.feedback.warning, backgroundColor: semantic.surface.inset };
    if (v === 'today') return { borderColor: semantic.border.focus, backgroundColor: semantic.surface.card };
    if (v === 'future') return { borderColor: semantic.border.subtle, backgroundColor: 'transparent', opacity: 0.5 };
    return { borderColor: semantic.border.subtle, backgroundColor: semantic.surface.inset };
  };

  return (
    <View testID={testID}>
      <Text style={styles.title}>{title}</Text>
      <View style={styles.row}>
        {days.map((d, i) => (
          <Pressable
            key={`${d.label}-${i}`}
            accessibilityRole="button"
            accessibilityLabel={d.accessibilityLabel}
            disabled={!onDayPress}
            onPress={() => onDayPress?.(i)}
            style={({ pressed }) => [styles.cell, fill(d.visual), pressed && onDayPress ? { opacity: 0.9 } : null]}
          >
            <Text style={[styles.label, { color: semantic.text.primary }]}>{d.label}</Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
}