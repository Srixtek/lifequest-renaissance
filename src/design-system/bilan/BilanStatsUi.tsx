import React from 'react';
import { Pressable, Text, View, type ViewStyle } from 'react-native';
import { Body, Chip } from '../ui';
import { BilanBarChart, BilanLineChart, BilanPieChart, type ChartPoint } from '../BilanCharts';
import { spacing, useColors, useThemedStyles } from '../theme';
import type { BilanPeriod } from '@/src/domain/services/bilanAnalyticsService';

export function PeriodSelector({
  value,
  onChange,
}: {
  value: BilanPeriod;
  onChange: (p: BilanPeriod) => void;
}) {
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginBottom: spacing.sm }}>
      <Chip label="7 jours" selected={value === '7d'} onPress={() => onChange('7d')} />
      <Chip label="30 jours" selected={value === '30d'} onPress={() => onChange('30d')} />
      <Chip label="1 an" selected={value === '365d'} onPress={() => onChange('365d')} />
      <Chip label="Total" selected={value === 'month'} onPress={() => onChange('month')} />
    </View>
  );
}

export function StatCard({
  title,
  children,
  accentColor,
  style,
}: {
  title: string;
  children: React.ReactNode;
  accentColor?: string;
  style?: ViewStyle;
}) {
  const styles = useThemedStyles((colors) => ({
    card: {
      marginTop: spacing.sm,
      padding: spacing.md,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: colors.line,
      backgroundColor: colors.bgElevated,
    },
    cardTitle: { color: colors.ink, fontWeight: '700' as const, marginBottom: 4 },
  }));
  return (
    <View style={[styles.card, accentColor ? { borderColor: accentColor } : null, style]}>
      <Text style={styles.cardTitle}>{title}</Text>
      {children}
    </View>
  );
}

export function ChartCard({
  title,
  points,
  accent,
  mode,
  emptyHint = 'Pas assez de données sur cette période.',
}: {
  title: string;
  points: ChartPoint[];
  accent: string;
  mode: 'line' | 'bar';
  emptyHint?: string;
}) {
  const hasData = points.some((p) => p.value != null);
  return (
    <StatCard title={title}>
      {hasData ? (
        mode === 'line' ? (
          <BilanLineChart points={points} accent={accent} />
        ) : (
          <BilanBarChart points={points} accent={accent} />
        )
      ) : (
        <EmptyChartState message={emptyHint} />
      )}
    </StatCard>
  );
}

export function EmptyChartState({ message }: { message: string }) {
  const styles = useThemedStyles((colors) => ({
    muted: { color: colors.muted, marginTop: spacing.xs },
  }));
  return <Text style={styles.muted}>{message}</Text>;
}

export function KpiLines({ lines }: { lines: Array<{ label: string; value: string }> }) {
  const styles = useThemedStyles((colors) => ({
    row: { flexDirection: 'row' as const, justifyContent: 'space-between', alignItems: 'center', marginTop: 4 },
    val: {
      color: colors.ink,
      fontWeight: '700' as const,
      flexShrink: 1,
      textAlign: 'right' as const,
      maxWidth: '58%',
    },
  }));
  return (
    <>
      {lines.map((k) => (
        <View key={k.label} style={styles.row}>
          <Body muted>{k.label}</Body>
          <Text style={styles.val}>{k.value}</Text>
        </View>
      ))}
    </>
  );
}

export function DistributionCard({
  title,
  slices,
  emptyHint = 'Aucune répartition pour cette période.',
}: {
  title: string;
  slices: Array<{ label: string; value: number; color: string }>;
  emptyHint?: string;
}) {
  const palette = useColors();
  const withColors =
    slices.length > 0
      ? slices
      : [];
  const pieSlices =
    withColors.length > 0
      ? withColors
      : [
          { label: 'Consommation', value: 0, color: palette.danger },
        ];
  const hasPositive = pieSlices.some((s) => s.value > 0);
  return (
    <StatCard title={title}>
      {hasPositive ? <BilanPieChart slices={pieSlices} /> : <EmptyChartState message={emptyHint} />}
    </StatCard>
  );
}

export function CalendarLegend() {
  const palette = useColors();
  const styles = useThemedStyles((colors) => ({
    row: { flexDirection: 'row' as const, flexWrap: 'wrap' as const, gap: spacing.sm, marginTop: spacing.xs, marginBottom: spacing.sm },
    item: { flexDirection: 'row' as const, alignItems: 'center' as const, gap: 4 },
    swatch: { width: 12, height: 12, borderRadius: 3 },
    label: { color: colors.muted, fontSize: 10, fontWeight: '600' as const },
  }));
  const items: Array<{ key: string; color: string; label: string }> = [
    { key: 'ok', color: palette.success, label: 'Objectif / succès' },
    { key: 'part', color: palette.warn, label: 'Partiel' },
    { key: 'fail', color: palette.danger, label: 'Écart' },
    { key: 'unk', color: palette.line, label: 'Non renseigné' },
    { key: 'fut', color: palette.bgElevated, label: 'Futur' },
  ];
  return (
    <View style={styles.row} accessibilityRole="summary">
      {items.map((it) => (
        <View key={it.key} style={styles.item}>
          <View style={[styles.swatch, { backgroundColor: it.color, borderWidth: 1, borderColor: palette.line }]} />
          <Text style={styles.label}>{it.label}</Text>
        </View>
      ))}
    </View>
  );
}
