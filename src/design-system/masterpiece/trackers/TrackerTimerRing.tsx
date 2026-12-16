import { Text, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import { spacing, typography, useThemedStyles } from '../../theme';
import { useMasterpieceSemanticTokens } from '../semanticTokens';

const DEFAULT = 120;
const STROKE = 8;

type Props = {
  timerLabel: string;
  progress?: number;
  caption?: string;
  size?: number;
  testID?: string;
};

export function TrackerTimerRing({ timerLabel, progress = 0, caption, size = DEFAULT, testID }: Props) {
  const semantic = useMasterpieceSemanticTokens();
  const styles = useThemedStyles(() => ({
    wrap: { alignItems: 'center', marginVertical: spacing.sm },
    ringBox: { width: size, height: size, alignItems: 'center', justifyContent: 'center' },
    svg: { position: 'absolute' as const },
    timer: {
      ...typography.title,
      color: semantic.text.primary,
      fontWeight: '800',
      fontVariant: ['tabular-nums'],
      fontSize: size > 100 ? 28 : 22,
    },
    caption: { ...typography.caption, color: semantic.text.secondary, textAlign: 'center', maxWidth: size + 24, marginTop: spacing.xs },
  }));

  const r = (size - STROKE) / 2;
  const c = 2 * Math.PI * r;
  const clamped = Math.max(0, Math.min(1, progress));
  const offset = c * (1 - clamped);

  return (
    <View
      style={styles.wrap}
      testID={testID}
      accessibilityRole="timer"
      accessibilityLabel={timerLabel}
    >
      <View style={styles.ringBox}>
        <Svg width={size} height={size} style={styles.svg}>
          <Circle cx={size / 2} cy={size / 2} r={r} stroke={semantic.border.subtle} strokeWidth={STROKE} fill="none" />
          <Circle
            cx={size / 2}
            cy={size / 2}
            r={r}
            stroke={semantic.accent.reward}
            strokeWidth={STROKE}
            fill="none"
            strokeDasharray={`${c} ${c}`}
            strokeDashoffset={offset}
            strokeLinecap="round"
            rotation="-90"
            origin={`${size / 2}, ${size / 2}`}
          />
        </Svg>
        <Text style={styles.timer}>{timerLabel}</Text>
      </View>
      {caption ? (
        <Text style={styles.caption} numberOfLines={2}>
          {caption}
        </Text>
      ) : null}
    </View>
  );
}