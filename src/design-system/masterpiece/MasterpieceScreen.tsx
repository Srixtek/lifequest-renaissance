import type { ReactNode } from 'react';
import { View, type ViewStyle } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import { useThemedStyles } from '../theme';
import { masterpieceRhythm } from './tokens';

type Props = {
  children: ReactNode;
  style?: ViewStyle;
};

/** Enveloppe écran Lifestyle — fond + padding horizontal MASTERPIECE. */
export function MasterpieceScreen({ children, style }: Props) {
  const styles = useThemedStyles((colors) => ({
    root: {
      flex: 1,
      backgroundColor: colors.bg,
      paddingHorizontal: masterpieceRhythm.screenPaddingH,
    },
  }));

  return (
    <Animated.View entering={FadeIn.duration(280)} style={[styles.root, style]}>
      {children}
    </Animated.View>
  );
}