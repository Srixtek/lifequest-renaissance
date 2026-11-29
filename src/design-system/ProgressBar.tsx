import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { spacing, typography, useColors, useThemedStyles } from './theme';

export function ProgressBar({
  progress,
  label,
  height = 10,
}: {
  progress: number;
  label?: string;
  height?: number;
}) {
  const colors = useColors();
  const styles = useThemedStyles((c) => ({
    wrap: { marginTop: spacing.sm },
    label: { ...typography.caption, color: c.muted, marginBottom: 4 },
    track: {
      width: '100%',
      backgroundColor: c.mist,
      overflow: 'hidden',
    },
    pct: { ...typography.caption, color: c.muted, marginTop: 4, textAlign: 'right' },
  }));
  const clamped = Math.max(0, Math.min(1, progress));
  const pct = Math.round(clamped * 100);

  return (
    <View style={styles.wrap} accessibilityRole="progressbar" accessibilityValue={{ min: 0, max: 100, now: pct }}>
      {label ? <Text style={styles.label}>{label}</Text> : null}
      <View style={[styles.track, { height, borderRadius: height / 2 }]}>
        <Svg width="100%" height={height} style={StyleSheet.absoluteFill}>
          <Defs>
            <LinearGradient id="xpGradThemed" x1="0" y1="0" x2="1" y2="0">
              <Stop offset="0" stopColor={colors.goldDim} />
              <Stop offset="1" stopColor={colors.gold} />
            </LinearGradient>
          </Defs>
          <Rect x="0" y="0" width="100%" height={height} rx={height / 2} fill={colors.mist} />
          <Rect x="0" y="0" width={`${pct}%`} height={height} rx={height / 2} fill="url(#xpGradThemed)" />
        </Svg>
      </View>
      {label ? null : <Text style={styles.pct}>{pct} %</Text>}
    </View>
  );
}