import { Text, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import { typography, useColors, useThemedStyles } from './theme';

const SIZE = 52;
const STROKE = 5;

export function AbstinenceTierRing({ progress, label }: { progress: number; label: string }) {
  const colors = useColors();
  const styles = useThemedStyles((c) => ({
    wrap: { alignItems: 'center', marginTop: 4 },
    label: { ...typography.caption, color: c.muted, marginTop: 4, textAlign: 'center' },
  }));
  const r = (SIZE - STROKE) / 2;
  const c = 2 * Math.PI * r;
  const clamped = Math.max(0, Math.min(1, progress));
  const offset = c * (1 - clamped);

  return (
    <View style={styles.wrap} accessibilityRole="progressbar" accessibilityValue={{ min: 0, max: 100, now: Math.round(clamped * 100) }}>
      <Svg width={SIZE} height={SIZE}>
        <Circle cx={SIZE / 2} cy={SIZE / 2} r={r} stroke={colors.mist} strokeWidth={STROKE} fill="none" />
        <Circle
          cx={SIZE / 2}
          cy={SIZE / 2}
          r={r}
          stroke={colors.gold}
          strokeWidth={STROKE}
          fill="none"
          strokeDasharray={`${c} ${c}`}
          strokeDashoffset={offset}
          strokeLinecap="round"
          rotation="-90"
          origin={`${SIZE / 2}, ${SIZE / 2}`}
        />
      </Svg>
      <Text style={styles.label} numberOfLines={2}>
        {label}
      </Text>
    </View>
  );
}