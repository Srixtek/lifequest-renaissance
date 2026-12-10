import type { ReactNode } from 'react';
import { Pressable, Text, View } from 'react-native';
import { ChevronRight, type LucideIcon } from 'lucide-react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { spacing, typography, useThemedStyles } from '../theme';
import { useMasterpieceSemanticTokens } from './semanticTokens';
import { MasterpieceCard } from './MasterpieceCard';

type Props = {
  title: string;
  subtitle?: string;
  /** Couleur d’accent locale (ex. catégorie habitude). */
  accentColor?: string;
  icon?: LucideIcon;
  leading?: ReactNode;
  testID?: string;
  accessibilityLabel?: string;
  enteringDelayMs?: number;
  onPress: () => void;
};

/** Ligne de liste premium (hub habitudes, paramètres, succès). */
export function MasterpieceListRow({
  title,
  subtitle,
  accentColor,
  icon: Icon,
  leading,
  testID,
  accessibilityLabel,
  enteringDelayMs = 0,
  onPress,
}: Props) {
  const semantic = useMasterpieceSemanticTokens();
  const titleColor = accentColor ?? semantic.text.primary;
  const chevronColor = accentColor ?? semantic.text.secondary;
  const styles = useThemedStyles(() => ({
    tile: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
      paddingVertical: spacing.xs,
    },
    name: { ...typography.subtitle, flex: 1, fontWeight: '700' as const },
    count: { ...typography.caption, color: semantic.text.secondary },
    chevron: { opacity: 0.65 },
  }));

  return (
    <Animated.View
      testID={testID}
      accessibilityLabel={accessibilityLabel ?? (subtitle ? `${title}, ${subtitle}` : title)}
      entering={FadeInDown.delay(enteringDelayMs).duration(280)}
    >
      <MasterpieceCard enteringDelayMs={0} style={{ marginBottom: 0 }}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={accessibilityLabel ?? title}
          onPress={onPress}
          style={({ pressed }) => [styles.tile, pressed && { opacity: 0.88 }]}
        >
          {leading}
          {Icon ? <Icon size={28} color={titleColor} /> : null}
          <View style={{ flex: 1 }}>
            <Text style={[styles.name, { color: titleColor }]} numberOfLines={1}>
              {title}
            </Text>
            {subtitle ? <Text style={styles.count}>{subtitle}</Text> : null}
          </View>
          <ChevronRight size={20} color={chevronColor} style={styles.chevron} />
        </Pressable>
      </MasterpieceCard>
    </Animated.View>
  );
}