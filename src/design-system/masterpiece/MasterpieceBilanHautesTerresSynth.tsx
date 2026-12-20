import { Platform, Text, View } from 'react-native';
import type { BilanHautesTerresSynth } from '../../domain/services/bilanHautesTerresSynthService';
import { HabitCategoryIcon } from '../HabitCategoryIcon';
import { spacing, typography, useThemedStyles } from '../theme';
import { MasterpieceMetricTile } from './MasterpieceMetricTile';
import { MasterpieceProgressStrip } from './atelier/MasterpieceProgressStrip';
import { MasterpieceBarChart } from './charts/MasterpieceBilanCharts';
import { useMasterpieceSemanticTokens } from './semanticTokens';
import { masterpieceElevationForDa } from './tokens';
import { useMasterpieceDaVariant } from './da/MasterpieceDaContext';

type Props = {
  synth: BilanHautesTerresSynth;
  periodDaysLabel: string;
};

export function MasterpieceBilanHautesTerresSynth({ synth, periodDaysLabel }: Props) {
  const semantic = useMasterpieceSemanticTokens();
  const daVariant = useMasterpieceDaVariant();
  const radius = masterpieceElevationForDa(daVariant).cardRadius;
  const styles = useThemedStyles(() => ({
    h1: {
      fontFamily: Platform.select({ ios: 'Georgia', android: 'serif', default: 'serif' }),
      fontSize: 22,
      color: semantic.text.primary,
      marginBottom: spacing.sm,
    },
    kpiRow: { flexDirection: 'row', gap: spacing.sm, marginBottom: spacing.md },
    kpi: { flex: 1 },
    card: {
      borderRadius: radius,
      borderWidth: 1,
      borderColor: semantic.border.subtle,
      backgroundColor: semantic.surface.card,
      padding: spacing.md,
      marginBottom: spacing.md,
    },
    cardTitle: { ...typography.subtitle, color: semantic.text.primary, marginBottom: 4 },
    cardSub: { ...typography.caption, color: semantic.text.secondary, marginBottom: spacing.sm },
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
      paddingVertical: spacing.sm,
      borderTopWidth: 1,
      borderTopColor: semantic.border.subtle,
    },
    mute: { ...typography.caption, color: semantic.text.secondary, marginTop: spacing.xs },
  }));

  const delta =
    synth.deltaLabel != null
      ? `${synth.deltaLabel.startsWith('+') || synth.deltaLabel.startsWith('-') ? synth.deltaLabel : synth.deltaLabel}`.replace(
          'période précédente',
          'période préc.',
        )
      : null;

  const chartPoints = synth.histogram.map((b) => ({ label: b.label, value: b.value }));

  return (
    <View testID="bilan-hautes-terres-synth">
      <Text style={styles.h1}>Bilan</Text>
      <View style={styles.kpiRow}>
        <View style={styles.kpi}>
          <MasterpieceMetricTile
            testID="bilan-kpi-active-days"
            label="Jours actifs"
            value={String(synth.activeDays)}
            hint={delta ?? undefined}
            borderColor={semantic.accent.reward}
          />
        </View>
        <View style={styles.kpi}>
          <MasterpieceMetricTile
            testID="bilan-kpi-streak"
            label="Série max."
            value={`${synth.maxStreakDays} j`}
            borderColor={semantic.accent.interactive}
          />
        </View>
      </View>
      <Text style={styles.mute}>
        Sur les {periodDaysLabel}, {synth.prevActiveDays} jours actifs sur la période précédente.
      </Text>
      <View style={[styles.card, { marginTop: spacing.md }]}>
        <Text style={styles.cardTitle}>Habitudes actives par jour</Text>
        <Text style={styles.cardSub}>Nombre de catégories renseignées (trackers + journal)</Text>
        <View testID="bilan-hautes-terres-histogram">
          <MasterpieceBarChart points={chartPoints} accent={semantic.accent.reward} />
        </View>
      </View>
      <Text style={[styles.cardTitle, { marginTop: spacing.sm }]}>Régularité</Text>
      <View style={styles.card}>
        {synth.regularity.map((line, index) => (
          <View
            key={line.categoryId}
            style={[styles.row, index === 0 ? { borderTopWidth: 0, paddingTop: 0 } : null]}
          >
            <HabitCategoryIcon categoryId={line.categoryId} size={20} color={line.color} />
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text style={{ fontWeight: '700', color: semantic.text.primary }}>{line.label}</Text>
              <MasterpieceProgressStrip
                progress={line.periodDays > 0 ? line.days / line.periodDays : 0}
                color={line.color}
                testID={`bilan-regularity-${line.categoryId}`}
              />
            </View>
            <Text style={{ fontWeight: '700', color: semantic.text.primary }}>{line.days} j</Text>
          </View>
        ))}
      </View>
    </View>
  );
}