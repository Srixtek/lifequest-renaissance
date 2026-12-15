import React from 'react';
import { View } from 'react-native';
import {
  BilanBarChart,
  BilanLineChart,
  BilanPieChart,
  type ChartPoint,
} from '../../BilanCharts';
import { MasterpieceRecordCard } from './MasterpieceRecordCard';

export type MasterpieceChartPoint = ChartPoint;

export function MasterpieceBarChart(props: {
  points: ChartPoint[];
  accent: string;
  height?: number;
  accessibilityLabel?: string;
}) {
  const { accessibilityLabel, points, ...rest } = props;
  const hasData = points.some((p) => p.value != null);
  return (
    <View
      accessible
      accessibilityRole="image"
      accessibilityLabel={
        accessibilityLabel ??
        (hasData
          ? `Histogramme, ${points.filter((p) => p.value != null).length} valeurs`
          : 'Histogramme vide')
      }
    >
      <BilanBarChart points={points} {...rest} />
    </View>
  );
}

export function MasterpieceLineChart(props: {
  points: ChartPoint[];
  accent: string;
  height?: number;
  accessibilityLabel?: string;
}) {
  const { accessibilityLabel, points, ...rest } = props;
  const hasData = points.some((p) => p.value != null);
  return (
    <View
      accessible
      accessibilityRole="image"
      accessibilityLabel={
        accessibilityLabel ??
        (hasData ? `Courbe d’évolution sur ${points.length} points` : 'Courbe vide')
      }
    >
      <BilanLineChart points={points} {...rest} />
    </View>
  );
}

export function MasterpieceDistributionChart(props: {
  slices: Array<{ label: string; value: number; color: string }>;
  accessibilityLabel?: string;
}) {
  return (
    <View
      accessible
      accessibilityRole="image"
      accessibilityLabel={props.accessibilityLabel ?? 'Répartition en anneau'}
    >
      <BilanPieChart slices={props.slices} />
    </View>
  );
}

export { MasterpieceRecordCard };