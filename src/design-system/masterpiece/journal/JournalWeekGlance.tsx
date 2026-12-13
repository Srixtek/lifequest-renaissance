import { Pressable, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { MasterpieceWeekCalendar } from '../calendar/WeekCalendar';
import { weekBoundsMondaySunday } from '@/src/domain/rules/weeklyTracking';
import { getDb } from '@/src/data/db/client';
import {
  aggregateJournalActivityCounts,
  DEFAULT_JOURNAL_DAY_FILTERS,
} from '@/src/domain/services/journalDayAggregateService';
import { LIFESTYLE_TABS } from '@/src/navigation/lifestyleTabPaths';
import { spacing, typography, useThemedStyles } from '../../theme';
import { useMasterpieceSemanticTokens } from '../semanticTokens';
import { MasterpieceCard } from '../MasterpieceCard';

type Props = {
  today: string;
};

/** Résumé compact semaine sur l'Accueil (lot H). */
export function JournalWeekGlance({ today }: Props) {
  const router = useRouter();
  const semantic = useMasterpieceSemanticTokens();
  const weekStart = weekBoundsMondaySunday(today).start;
  const [activity, setActivity] = useState<Record<string, number>>({});
  const styles = useThemedStyles(() => ({
    title: { ...typography.caption, color: semantic.text.secondary, marginBottom: spacing.xs },
    link: { ...typography.caption, color: semantic.accent.interactive, fontWeight: '700', marginTop: spacing.sm },
  }));

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const db = await getDb();
      const { end } = weekBoundsMondaySunday(today);
      const counts = await aggregateJournalActivityCounts(db, weekStart, end, DEFAULT_JOURNAL_DAY_FILTERS);
      if (!cancelled) setActivity(counts);
    })();
    return () => {
      cancelled = true;
    };
  }, [today, weekStart]);

  return (
    <View testID="camp-journal-week-glance">
    <MasterpieceCard>
      <Text style={styles.title}>Cette semaine au journal</Text>
      <MasterpieceWeekCalendar
        today={today}
        weekAnchor={weekStart}
        selectedDate={today}
        onSelectDate={() => router.push(LIFESTYLE_TABS.journal as never)}
        activityByDate={activity}
        testID="camp-journal-week-strip"
      />
      <Pressable onPress={() => router.push(LIFESTYLE_TABS.journal as never)}>
        <Text style={styles.link}>Ouvrir le journal</Text>
      </Pressable>
    </MasterpieceCard>
    </View>
  );
}