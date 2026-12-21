import type { ReactNode } from 'react';
import { type StyleProp, View, type ViewStyle } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { spacing, useThemedStyles } from '../theme';
import { masterpieceElevation, masterpieceElevationForDa } from './tokens';
import { useMasterpieceSemanticTokens } from './semanticTokens';
import { useMasterpieceDaVariant } from './da/MasterpieceDaContext';
import { nocturneCardElevation } from './nocturne/nocturneSurfaces';

type Props = {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
  /** Délai d’entrée Reanimated (ms). */
  enteringDelayMs?: number;
  /** Bord gauche coloré (Lumière atelier — catégorie / section). */
  accentBorderColor?: string;
};

/** Carte surface premium Lifestyle MASTERPIECE — marges et relief unifiés. */
export function MasterpieceCard({ children, style, enteringDelayMs = 0, accentBorderColor }: Props) {
  const semantic = useMasterpieceSemanticTokens();
  const daVariant = useMasterpieceDaVariant();
  const nocturne = daVariant === 'nocturne';
  const elevation = masterpieceElevationForDa(daVariant);
  const styles = useThemedStyles(() => ({
    card: {
      padding: spacing.md,
      borderRadius: elevation.cardRadius,
      marginBottom: spacing.sm,
      ...(nocturne
        ? nocturneCardElevation(semantic)
        : {
            borderWidth: masterpieceElevation.surfaceBorderWidth,
            borderColor: semantic.border.strong,
            backgroundColor: semantic.surface.card,
            ...(accentBorderColor
              ? {
                  borderLeftWidth: 3,
                  borderLeftColor: accentBorderColor,
                  paddingLeft: spacing.md - 1,
                }
              : null),
          }),
    },
  }));

  return (
    <Animated.View entering={FadeInDown.delay(enteringDelayMs).duration(320)} style={[styles.card, style]}>
      {children}
    </Animated.View>
  );
}