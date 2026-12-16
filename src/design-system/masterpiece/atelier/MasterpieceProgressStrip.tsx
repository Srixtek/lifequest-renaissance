import { View } from 'react-native';
import { useMasterpieceSemanticTokens } from '../semanticTokens';

type Props = {
  /** 0–1 */
  progress: number;
  color?: string;
  testID?: string;
};

/** Barre de progression horizontale 4 px — direction Lumière atelier. */
export function MasterpieceProgressStrip({ progress, color, testID }: Props) {
  const semantic = useMasterpieceSemanticTokens();
  const p = Math.min(1, Math.max(0, progress));
  const fill = color ?? semantic.accent.interactive;
  return (
    <View
      testID={testID}
      accessibilityRole="progressbar"
      accessibilityValue={{ min: 0, max: 100, now: Math.round(p * 100) }}
      style={{
        height: 4,
        borderRadius: 2,
        backgroundColor: semantic.surface.inset,
        overflow: 'hidden',
        marginTop: 6,
      }}
    >
      <View style={{ height: 4, width: `${p * 100}%`, backgroundColor: fill, borderRadius: 2 }} />
    </View>
  );
}