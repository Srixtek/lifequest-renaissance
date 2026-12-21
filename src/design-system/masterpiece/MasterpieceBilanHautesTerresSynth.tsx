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
    kpiRow: { flexDirection: 'row', gap: 8, marginBottom: spacing.xs, alignItems: 'stretch' },
    kpi: { flex: 1, minWidth: 0 },
    card: {
      borderRadius: radius,
      borderWidth: 1,
      borderColor: semantic.border.subtle,
      backgroundColor: semantic.surface.card,
      padding: spacing.sm + 2,
      marginBottom: spacing.sm,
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
    mute: { ...typography.caption, color: semantic.text.secondary, marginTop: 2, marginBottom: spacing.xs },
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
      <Text style={styles.mute} numberOfLines={2}>
        Période {periodDaysLabel} · {synth.prevActiveDays} j actifs période préc.
      </Text>
      <View style={[styles.card, { marginTop: spacing.xs }]}>
        <Text style={styles.cardTitle}>Catégories renseignées / jour</Text>
        <Text style={styles.cardSub} numberOfLines={2}>
          Moyenne par créneau · 0 à 7 catégories avec saisie
        </Text>
        <View testID="bilan-hautes-terres-histogram">
          <MasterpieceBarChart
            points={chartPoints}
            accent={semantic.accent.reward}
            accessibilityLabel={`Histogramme catégories par jour, moyennes de 0 à 7 sur ${chartPoints.length} créneaux.`}
          />
        </View>
      </View>
      <View style={[styles.card, { marginTop: spacing.sm }]}>
        <Text style={styles.cardTitle}>Régularité 7 habitudes</Text>
        <Text style={styles.cardSub}>Jours avec saisie tracker par catégorie (unité : jour)</Text>
        {synth.regularity.map((line, index) => (
          <View
            key={line.categoryId}
            style={[styles.row, index === 0 ? { borderTopWidth: 0, paddingTop: 0 } : null]}
          >
            <HabitCategoryIcon categoryId={line.categoryId} size={20} color={line.color} />
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text
                style={{ fontWeight: '700', color: semantic.text.primary }}
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.85}
              >
                {line.label}
              </Text>
              <MasterpieceProgressStrip
                progress={line.periodDays > 0 ? line.days / line.periodDays : 0}
                color={line.color}
                testID={`bilan-regularity-${line.categoryId}`}
              />
            </View>
            <Text
              style={{ fontWeight: '700', color: semantic.text.primary }}
              accessibilityLabel={`${line.label} : ${line.days} jours renseignés sur ${line.periodDays}`}
            >
              {line.days}/{line.periodDays} j
            </Text>
          </View>
        ))}
      </View>
    </View>
  );
}