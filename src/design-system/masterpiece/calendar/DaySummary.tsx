import { Text, View } from 'react-native';
import { spacing, typography, useThemedStyles } from '../../theme';
import { useMasterpieceSemanticTokens } from '../semanticTokens';
import { MasterpieceCard } from '../MasterpieceCard';
import type { JournalDaySummary } from '@/src/domain/services/journalDayAggregateService';

type Props = {
  localDate: string;
  summary: JournalDaySummary;
  testID?: string;
};

export function DaySummary({ localDate, summary, testID = 'journal-day-summary' }: Props) {
  const semantic = useMasterpieceSemanticTokens();
  const styles = useThemedStyles(() => ({
    title: { ...typography.subtitle, color: semantic.text.primary, fontWeight: '800' },
    row: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginTop: spacing.sm },
    metric: {
      minWidth: '45%',
      flexGrow: 1,
      padding: spacing.sm,
      borderRadius: 10,
      backgroundColor: semantic.surface.inset,
    },
    metricLabel: { ...typography.caption, color: semantic.text.secondary },
    metricValue: { ...typography.title, color: semantic.accent.reward, fontWeight: '800', marginTop: 2 },
  }));

  const metrics = [
    { id: 'acts', label: 'Activités', value: String(summary.activityCount) },
    { id: 'stars', label: 'Étoiles', value: summary.starsEarned > 0 ? `+${summary.starsEarned}` : '—' },
    { id: 'missions', label: 'Objectifs / missions', value: String(summary.missionsCount) },
    { id: 'routines', label: 'Routines', value: String(summary.routinesCount) },
  ];

  return (
    <View testID={testID}>
    <MasterpieceCard>
      <Text style={styles.title}>Résumé — {localDate}</Text>
      <View style={styles.row}>
        {metrics.map((m) => (
          <View key={m.id} style={styles.metric}>
            <Text style={styles.metricLabel}>{m.label}</Text>
            <Text style={styles.metricValue}>{m.value}</Text>
          </View>
        ))}
      </View>
    </MasterpieceCard>
    </View>
  );
}