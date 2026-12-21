import React from 'react';
import { Pressable, Text, View, type ViewStyle } from 'react-native';
import { Body, Chip } from '../ui';
import { BilanBarChart, BilanLineChart, BilanPieChart, type ChartPoint } from '../BilanCharts';
import {
  MasterpieceBarChart,
  MasterpieceDistributionChart,
  MasterpieceLineChart,
} from '../masterpiece/charts/MasterpieceBilanCharts';
import { spacing, useColors, useThemedStyles } from '../theme';
import type { BilanPeriod } from '@/src/domain/services/bilanAnalyticsService';

export function PeriodSelector({
  value,
  onChange,
  showCalendarMonth = false,
}: {
  value: BilanPeriod;
  onChange: (p: BilanPeriod) => void;
  showCalendarMonth?: boolean;
}) {
  const chips: Array<{ id: BilanPeriod; label: string }> = [
    { id: '7d', label: '7 jours' },
    { id: '30d', label: '30 jours' },
    { id: '90d', label: '90 jours' },
    { id: '365d', label: '1 an' },
    { id: 'all', label: 'Depuis le début' },
  ];
  if (showCalendarMonth) chips.push({ id: 'month', label: 'Mois calendrier' });
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginBottom: spacing.sm }}>
      {chips.map((c) => (
        <Chip key={c.id} label={c.label} selected={value === c.id} onPress={() => onChange(c.id)} />
      ))}
    </View>
  );
}

export function PeriodCoverageBanner({ label }: { label: string }) {
  const styles = useThemedStyles((colors) => ({
    banner: {
      paddingVertical: spacing.xs,
      paddingHorizontal: spacing.sm,
      borderRadius: 8,
      backgroundColor: colors.bgElevated,
      borderWidth: 1,
      borderColor: colors.line,
      marginBottom: spacing.sm,
    },
    text: { color: colors.muted, fontSize: 12, fontWeight: '600' },
  }));
  return (
    <View style={styles.banner} accessibilityRole="text">
      <Text style={styles.text}>{label}</Text>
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
  masterpiece = false,
}: {
  title: string;
  points: ChartPoint[];
  accent: string;
  mode: 'line' | 'bar';
  emptyHint?: string;
  masterpiece?: boolean;
}) {
  const hasData = points.some((p) => p.value != null);
  const LineChart = masterpiece ? MasterpieceLineChart : BilanLineChart;
  const BarChart = masterpiece ? MasterpieceBarChart : BilanBarChart;
  return (
    <StatCard title={title}>
      {hasData ? (
        mode === 'line' ? (
          <LineChart points={points} accent={accent} accessibilityLabel={title} />
        ) : (
          <BarChart points={points} accent={accent} accessibilityLabel={title} />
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
  masterpiece = false,
}: {
  title: string;
  slices: Array<{ label: string; value: number; color: string }>;
  emptyHint?: string;
  masterpiece?: boolean;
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
      {hasPositive ? (
        masterpiece ? (
          <MasterpieceDistributionChart slices={pieSlices} accessibilityLabel={title} />
        ) : (
          <BilanPieChart slices={pieSlices} />
        )
      ) : (
        <EmptyChartState message={emptyHint} />
      )}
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
