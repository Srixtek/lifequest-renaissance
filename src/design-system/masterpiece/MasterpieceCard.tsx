import type { ReactNode } from 'react';
import { View, type ViewStyle } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { radius, spacing, useThemedStyles } from '../theme';

type Props = {
  children: ReactNode;
  style?: ViewStyle;
  /** Délai d’entrée Reanimated (ms). */
  enteringDelayMs?: number;
};

/** Carte surface premium Lifestyle MASTERPIECE — marges et relief unifiés. */
export function MasterpieceCard({ children, style, enteringDelayMs = 0 }: Props) {
  const styles = useThemedStyles((colors) => ({
    card: {
      padding: spacing.md,
      borderRadius: radius.lg,
      borderWidth: 1,
      borderColor: colors.lineBright,
      backgroundColor: colors.card,
      marginBottom: spacing.sm,
    },
  }));

  return (
    <Animated.View entering={FadeInDown.delay(enteringDelayMs).duration(320)} style={[styles.card, style]}>
      {children}
    </Animated.View>
  );
}