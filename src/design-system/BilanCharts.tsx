import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import Svg, { Circle, Path, Rect, Text as SvgText } from 'react-native-svg';
import {
  bilanChartBarX,
  bilanChartBarWidth,
  bilanChartLineX,
  bilanChartViewWidth,
} from './bilanChartGeometry';
import { colors, spacing } from './theme';

export type ChartPoint = { label: string; value: number | null };

type BarProps = {
  points: ChartPoint[];
  accent: string;
  height?: number;
};

export function BilanBarChart({ points, accent, height = 72 }: BarProps) {
  if (points.length === 0) return null;
  const n = points.length;
  const w = bilanChartViewWidth(n, 'bar');
  const barW = bilanChartBarWidth(n);
  const numeric = points.map((p) => (p.value != null && p.value >= 0 ? p.value : 0));
  const max = Math.max(...numeric, 1);
  return (
    <Svg width="100%" height={height} viewBox={`0 0 ${w} ${height}`}>
      {points.map((p, i) => {
        const val = p.value;
        if (val == null) {
          return (
            <Rect
              key={p.label + i}
              x={bilanChartBarX(i, n)}
              y={height - 16}
              width={barW}
              height={3}
              fill={colors.bgElevated}
              stroke={colors.line}
              strokeWidth={1}
              rx={1}
            />
          );
        }
        const h = Math.max(val > 0 ? 4 : 3, (val / max) * (height - 22));
        const fill = val > 0 ? accent : colors.muted;
        return (
          <Rect
            key={p.label + i}
            x={bilanChartBarX(i, n)}
            y={height - 14 - h}
            width={barW}
            height={h}
            fill={fill}
            rx={2}
          />
        );
      })}
      <SvgText x={0} y={height - 2} fill={colors.muted} fontSize="7">
        {points[0]?.label} → {points[points.length - 1]?.label}
      </SvgText>
    </Svg>
  );
}

type LineProps = BarProps;

export function BilanLineChart({ points, accent, height = 80 }: LineProps) {
  const vals = points.map((p) => p.value);
  const known = vals.filter((v): v is number => v != null);
  if (known.length === 0) return null;
  const n = points.length;
  const w = bilanChartViewWidth(n, 'line');
  const max = Math.max(...known, 1);
  const min = Math.min(...known, 0);
  const span = max - min || 1;
  const segments: string[] = [];
  let d = '';
  let started = false;
  points.forEach((p, i) => {
    if (p.value == null) {
      if (d.trim()) segments.push(d.trim());
      d = '';
      started = false;
      return;
    }
    const x = bilanChartLineX(i, n);
    const y = height - 16 - ((p.value - min) / span) * (height - 28);
    d += `${started ? 'L' : 'M'}${x},${y} `;
    started = true;
  });
  if (d.trim()) segments.push(d.trim());
  return (
    <Svg width="100%" height={height} viewBox={`0 0 ${w} ${height}`}>
      {segments.map((seg, idx) => (
        <Path key={`seg-${idx}`} d={seg} stroke={accent} strokeWidth={2} fill="none" />
      ))}
      {points.map((p, i) => {
        if (p.value == null) return null;
        const x = bilanChartLineX(i, n);
        const y = height - 16 - ((p.value - min) / span) * (height - 28);
        return (
          <Circle
            key={p.label + i}
            cx={x}
            cy={y}
            r={3}
            fill={p.value > 0 ? accent : colors.line}
          />
        );
      })}
      <SvgText x={0} y={height - 2} fill={colors.muted} fontSize="7">
        Évolution — point absent si jour non renseigné
      </SvgText>
    </Svg>
  );
};

type PieSlice = { label: string; value: number; color: string };

export function BilanPieChart({ slices, size = 88 }: { slices: PieSlice[]; size?: number }) {
  const total = slices.reduce((s, x) => s + x.value, 0);
  if (total <= 0) return null;
  const r = size / 2 - 4;
  const cx = size / 2;
  const cy = size / 2;
  let angle = -Math.PI / 2;
  const paths: React.ReactNode[] = [];
  slices.forEach((s, i) => {
    const sweep = (s.value / total) * Math.PI * 2;
    const x1 = cx + r * Math.cos(angle);
    const y1 = cy + r * Math.sin(angle);
    angle += sweep;
    const x2 = cx + r * Math.cos(angle);
    const y2 = cy + r * Math.sin(angle);
    const large = sweep > Math.PI ? 1 : 0;
    paths.push(
      <Path
        key={s.label + i}
        d={`M ${cx} ${cy} L ${x1} ${y1} A ${r} ${r} 0 ${large} 1 ${x2} ${y2} Z`}
        fill={s.color}
      />,
    );
  });
  return (
    <View style={styles.pieWrap}>
      <Svg width={size} height={size}>
        {paths}
        <Circle cx={cx} cy={cy} r={r * 0.45} fill={colors.bgElevated} />
      </Svg>
      <View style={styles.pieLegend}>
        {slices.map((s) => (
          <View key={s.label} style={styles.legendRow}>
            <View style={[styles.dot, { backgroundColor: s.color }]} />
            <Text style={styles.legendText}>{s.label} · {s.value} %</Text>
          </View>
        ))}
      </View>
    </View>
  );
}

export function BilanViewTabs({
  value,
  onChange,
}: {
  value: 'overview' | 'calendar' | 'category';
  onChange: (v: 'overview' | 'calendar' | 'category') => void;
}) {
  const tabs: { id: 'overview' | 'calendar' | 'category'; label: string }[] = [
    { id: 'overview', label: "Vue d'ensemble" },
    { id: 'calendar', label: 'Calendrier' },
    { id: 'category', label: 'Stats catégorie' },
  ];
  return (
    <View style={styles.tabRow}>
      {tabs.map((t) => (
        <Text
          key={t.id}
          accessibilityRole="button"
          onPress={() => onChange(t.id)}
          style={[styles.tab, value === t.id && styles.tabOn]}
        >
          {t.label}
        </Text>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  pieWrap: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, marginTop: spacing.sm },
  pieLegend: { flex: 1, gap: 4 },
  legendRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  legendText: { color: colors.muted, fontSize: 12 },
  tabRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginBottom: spacing.md },
  tab: {
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.line,
    color: colors.muted,
    fontWeight: '600',
    overflow: 'hidden',
  },
  tabOn: { borderColor: colors.ember, color: colors.ink, backgroundColor: colors.bgElevated },
});