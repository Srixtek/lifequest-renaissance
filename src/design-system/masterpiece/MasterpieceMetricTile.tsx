import { Text, View } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { spacing, typography, useColors, useThemedStyles } from '../theme';
import { masterpieceElevation } from './tokens';

type Props = {
  label: string;
  value: string;
  accent?: boolean;
};

export function MasterpieceMetricTile({ label, value, accent }: Props) {
  const colors = useColors();
  const styles = useThemedStyles((c) => ({
    wrap: {
      flex: 1,
      minWidth: 108,
      borderRadius: masterpieceElevation.cardRadius,
      overflow: 'hidden',
      borderWidth: masterpieceElevation.surfaceBorderWidth,
      borderColor: c.lineBright,
      minHeight: 72,
      justifyContent: 'flex-end',
      padding: spacing.sm,
    },
    label: { ...typography.caption, color: c.muted },
    value: {
      ...typography.subtitle,
      color: accent ? c.goldBright : c.ink,
      fontWeight: '800',
      marginTop: 4,
    },
  }));

  return (
    <View style={styles.wrap}>
      <Svg width="100%" height="100%" style={{ position: 'absolute', left: 0, top: 0, right: 0, bottom: 0 }}>
        <Defs>
          <LinearGradient id="metricGrad" x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor={colors.card} stopOpacity="1" />
            <Stop offset="1" stopColor={colors.mist} stopOpacity="1" />
          </LinearGradient>
        </Defs>
        <Rect x="0" y="0" width="100%" height="100%" fill="url(#metricGrad)" />
      </Svg>
      <Text style={styles.label}>{label}</Text>
      <Text style={styles.value}>{value}</Text>
    </View>
  );
}