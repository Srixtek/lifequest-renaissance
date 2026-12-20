import { Text, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import { typography, useThemedStyles } from '../theme';

const DIAL_SIZE = 107;
const RING_PADDING = 4;
const STROKE = 7;

const TRACK_COLOR = '#ffffff12';
const INNER_FILL = '#102329';

type Props = {
  progress: number;
  timerLabel: string;
  capLabel: string;
  accentColor: string;
  testID?: string;
};

/** Grand anneau chrono DA Hautes Terres — timer tabular au centre, cap palier dessous. */
export function MasterpieceChronoDial({
  progress,
  timerLabel,
  capLabel,
  accentColor,
  testID = 'lifestyle-camp-chrono-dial',
}: Props) {
  const styles = useThemedStyles(() => ({
    wrap: { alignItems: 'center', marginVertical: 6 },
    dialOuter: {
      width: DIAL_SIZE,
      height: DIAL_SIZE,
      alignItems: 'center',
      justifyContent: 'center',
    },
    innerDisc: {
      position: 'absolute',
      width: DIAL_SIZE - RING_PADDING * 2 - STROKE,
      height: DIAL_SIZE - RING_PADDING * 2 - STROKE,
      borderRadius: (DIAL_SIZE - RING_PADDING * 2 - STROKE) / 2,
      backgroundColor: INNER_FILL,
      alignItems: 'center',
      justifyContent: 'center',
    },
    digits: {
      fontSize: 19,
      fontWeight: '600',
      color: '#eff6f0',
      fontVariant: ['tabular-nums'],
      letterSpacing: -0.65,
      textAlign: 'center',
    },
    cap: {
      ...typography.caption,
      fontSize: 11,
      color: '#a4b9b8',
      marginTop: 2,
      textAlign: 'center',
    },
  }));

  const r = (DIAL_SIZE - STROKE) / 2 - RING_PADDING;
  const c = 2 * Math.PI * r;
  const clamped = Math.max(0, Math.min(1, progress));
  const offset = c * (1 - clamped);
  const cx = DIAL_SIZE / 2;
  const cy = DIAL_SIZE / 2;

  return (
    <View
      style={styles.wrap}
      testID={testID}
      accessibilityRole="progressbar"
      accessibilityValue={{ min: 0, max: 100, now: Math.round(clamped * 100) }}
      accessibilityLabel={`Chrono ${timerLabel}, ${capLabel}`}
    >
      <View style={styles.dialOuter}>
        <Svg width={DIAL_SIZE} height={DIAL_SIZE}>
          <Circle cx={cx} cy={cy} r={r} stroke={TRACK_COLOR} strokeWidth={STROKE} fill="none" />
          <Circle
            cx={cx}
            cy={cy}
            r={r}
            stroke={accentColor}
            strokeWidth={STROKE}
            fill="none"
            strokeDasharray={`${c} ${c}`}
            strokeDashoffset={offset}
            strokeLinecap="round"
            rotation="-90"
            origin={`${cx}, ${cy}`}
          />
        </Svg>
        <View style={styles.innerDisc} pointerEvents="none">
          <Text style={styles.digits} numberOfLines={1}>
            {timerLabel}
          </Text>
          {capLabel ? <Text style={styles.cap}>{capLabel}</Text> : null}
        </View>
      </View>
    </View>
  );
}

export function tierCapDurationSec(next: {
  progress: number;
  remainingSec: number;
}): number {
  if (next.progress >= 1) return 0;
  if (next.progress <= 0.001) return Math.max(0, next.remainingSec);
  return Math.round(next.remainingSec / (1 - next.progress));
}