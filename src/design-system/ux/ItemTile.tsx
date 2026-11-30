import { Pressable, Text, View } from 'react-native';
import { spacing, typography, useThemedStyles } from '../theme';
import { MIN_TOUCH_DP } from './touch';

type Props = {
  label: string;
  sublabel?: string;
  selected?: boolean;
  highlight?: boolean;
  disabled?: boolean;
  badge?: string;
  art?: React.ReactNode;
  onPress: () => void;
  onLongPress?: () => void;
  testID?: string;
};

export function ItemTile({
  label,
  sublabel,
  selected,
  highlight,
  disabled,
  badge,
  art,
  onPress,
  onLongPress,
  testID,
}: Props) {
  const styles = useThemedStyles((colors) => ({
    cell: {
      aspectRatio: 1,
      borderRadius: 12,
      borderWidth: 1.5,
      borderColor: colors.lineBright,
      backgroundColor: colors.card,
      alignItems: 'center',
      justifyContent: 'center',
      padding: spacing.xs,
      minHeight: MIN_TOUCH_DP,
    },
    selected: { borderColor: colors.gold, backgroundColor: colors.cardHighlight },
    highlight: { borderColor: colors.emerald },
    disabled: { opacity: 0.45 },
    badge: {
      position: 'absolute',
      top: 4,
      right: 4,
      backgroundColor: colors.mist,
      borderRadius: 6,
      paddingHorizontal: 4,
      paddingVertical: 2,
    },
    badgeText: { fontSize: 9, fontWeight: '700', color: colors.muted },
    label: { ...typography.caption, color: colors.ink, fontWeight: '700', textAlign: 'center', marginTop: 4 },
    sub: { ...typography.caption, color: colors.muted, fontSize: 10, textAlign: 'center', marginTop: 2 },
  }));

  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityState={{ disabled: !!disabled, selected: !!selected }}
      disabled={disabled}
      onPress={onPress}
      onLongPress={onLongPress}
      style={({ pressed }) => [
        styles.cell,
        selected && styles.selected,
        highlight && styles.highlight,
        disabled && styles.disabled,
        pressed && !disabled && { opacity: 0.88 },
      ]}
    >
      {badge ? (
        <View style={styles.badge}>
          <Text style={styles.badgeText}>{badge}</Text>
        </View>
      ) : null}
      {art}
      <Text style={styles.label} numberOfLines={2}>
        {label}
      </Text>
      {sublabel ? (
        <Text style={styles.sub} numberOfLines={2}>
          {sublabel}
        </Text>
      ) : null}
    </Pressable>
  );
}