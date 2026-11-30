import { Text, View } from 'react-native';
import { spacing, typography, useThemedStyles } from '../theme';

export type ResourceChip = {
  id: string;
  label: string;
  value: string | number;
  accent?: 'gold' | 'shard' | 'neutral';
};

type Props = {
  items: ResourceChip[];
};

export function ResourceBar({ items }: Props) {
  const styles = useThemedStyles((colors) => ({
    row: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: spacing.xs,
      marginBottom: spacing.sm,
    },
    chip: {
      flexGrow: 1,
      flexBasis: '30%',
      minWidth: 96,
      borderRadius: 10,
      borderWidth: 1,
      borderColor: colors.lineBright,
      backgroundColor: colors.bgElevated,
      paddingVertical: spacing.xs,
      paddingHorizontal: spacing.sm,
    },
    label: { ...typography.caption, color: colors.muted, fontSize: 10 },
    value: { ...typography.subtitle, fontWeight: '800', marginTop: 2 },
    gold: { color: colors.goldBright },
    shard: { color: colors.success },
    neutral: { color: colors.ink },
  }));

  const valueStyle = (accent?: ResourceChip['accent']) => {
    if (accent === 'gold') return styles.gold;
    if (accent === 'shard') return styles.shard;
    return styles.neutral;
  };

  return (
    <View style={styles.row} accessibilityRole="summary">
      {items.map((item) => (
        <View key={item.id} style={styles.chip} accessibilityLabel={`${item.label} ${item.value}`}>
          <Text style={styles.label}>{item.label}</Text>
          <Text style={[styles.value, valueStyle(item.accent)]} numberOfLines={1}>
            {item.value}
          </Text>
        </View>
      ))}
    </View>
  );
}