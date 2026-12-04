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
  /** Tuile visuelle : art + libellé court, sans sous-texte par défaut. */
  compact?: boolean;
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
  compact,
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
      top: 3,
      right: 3,
      backgroundColor: colors.mist,
      borderRadius: 6,
      paddingHorizontal: 5,
      paddingVertical: 2,
      maxWidth: '88%',
      zIndex: 2,
    },
    badgeText: { fontSize: 8, fontWeight: '700', color: colors.muted, flexShrink: 1 },
    artSlot: { flex: 1, alignItems: 'center', justifyContent: 'center', minHeight: compact ? 40 : 0 },
    label: {
      ...typography.caption,
      color: colors.ink,
      fontWeight: '700',
      textAlign: 'center',
      marginTop: compact && art ? 2 : 4,
      fontSize: compact ? 10 : undefined,
    },
    sub: { ...typography.caption, color: colors.muted, fontSize: 10, textAlign: 'center', marginTop: 2 },
  }));

  const showSub = sublabel && !(compact && art);

  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={label}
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
          <Text style={styles.badgeText} numberOfLines={1}>
            {badge}
          </Text>
        </View>
      ) : null}
      {art ? <View style={styles.artSlot}>{art}</View> : null}
      <Text style={styles.label} numberOfLines={art ? 1 : 2}>
        {label}
      </Text>
      {showSub ? (
        <Text style={styles.sub} numberOfLines={1}>
          {sublabel}
        </Text>
      ) : null}
    </Pressable>
  );
}