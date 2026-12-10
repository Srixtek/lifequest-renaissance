import type { ReactNode } from 'react';
import { View, type ViewStyle } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { spacing, useThemedStyles } from '../theme';
import { masterpieceElevation } from './tokens';
import { useMasterpieceSemanticTokens } from './semanticTokens';

type Props = {
  children: ReactNode;
  style?: ViewStyle;
  /** Délai d’entrée Reanimated (ms). */
  enteringDelayMs?: number;
};

/** Carte surface premium Lifestyle MASTERPIECE — marges et relief unifiés. */
export function MasterpieceCard({ children, style, enteringDelayMs = 0 }: Props) {
  const semantic = useMasterpieceSemanticTokens();
  const styles = useThemedStyles(() => ({
    card: {
      padding: spacing.md,
      borderRadius: masterpieceElevation.cardRadius,
      borderWidth: masterpieceElevation.surfaceBorderWidth,
      borderColor: semantic.border.strong,
      backgroundColor: semantic.surface.card,
      marginBottom: spacing.sm,
    },
  }));

  return (
    <Animated.View entering={FadeInDown.delay(enteringDelayMs).duration(320)} style={[styles.card, style]}>
      {children}
    </Animated.View>
  );
}