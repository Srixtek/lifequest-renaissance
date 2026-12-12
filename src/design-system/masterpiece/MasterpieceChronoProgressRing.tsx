import { Text, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import { typography, useThemedStyles } from '../theme';
import { useMasterpieceSemanticTokens } from './semanticTokens';

const SIZE = 48;
const STROKE = 4;

type Props = {
  progress: number;
  caption: string;
};

/** Anneau SVG palier suivant — tokens sémantiques MASTERPIECE (Accueil M2). */
export function MasterpieceChronoProgressRing({ progress, caption }: Props) {
  const semantic = useMasterpieceSemanticTokens();
  const styles = useThemedStyles(() => ({
    wrap: { alignItems: 'center', justifyContent: 'center' },
    caption: {
      ...typography.caption,
      color: semantic.text.secondary,
      marginTop: 4,
      textAlign: 'center',
      fontSize: 10,
      maxWidth: SIZE + 16,
    },
  }));

  const r = (SIZE - STROKE) / 2;
  const c = 2 * Math.PI * r;
  const clamped = Math.max(0, Math.min(1, progress));
  const offset = c * (1 - clamped);

  return (
    <View
      style={styles.wrap}
      accessibilityRole="progressbar"
      accessibilityValue={{ min: 0, max: 100, now: Math.round(clamped * 100) }}
    >
      <Svg width={SIZE} height={SIZE}>
        <Circle
          cx={SIZE / 2}
          cy={SIZE / 2}
          r={r}
          stroke={semantic.border.subtle}
          strokeWidth={STROKE}
          fill="none"
        />
        <Circle
          cx={SIZE / 2}
          cy={SIZE / 2}
          r={r}
          stroke={semantic.accent.reward}
          strokeWidth={STROKE}
          fill="none"
          strokeDasharray={`${c} ${c}`}
          strokeDashoffset={offset}
          strokeLinecap="round"
          rotation="-90"
          origin={`${SIZE / 2}, ${SIZE / 2}`}
        />
      </Svg>
      <Text style={styles.caption} numberOfLines={2}>
        {caption}
      </Text>
    </View>
  );
}