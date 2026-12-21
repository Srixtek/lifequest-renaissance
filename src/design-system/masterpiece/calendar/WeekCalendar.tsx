import { Pressable, ScrollView, Text, View, useWindowDimensions } from 'react-native';
import { addDays } from '@/src/domain/rules/dates';
import { weekBoundsMondaySunday } from '@/src/domain/rules/weeklyTracking';
import { spacing, typography, useThemedStyles } from '../../theme';
import { useMasterpieceSemanticTokens } from '../semanticTokens';
import type { CalendarDay } from './types';

type Props = {
  today: string;
  /** Semaine affichée (n'importe quel jour de la semaine ISO lun–dim). */
  weekAnchor: string;
  selectedDate: string;
  onSelectDate: (date: string) => void;
  activityByDate?: Record<string, number>;
  testID?: string;
};

function activityLevel(count: number): 0 | 1 | 2 | 3 {
  if (count <= 0) return 0;
  if (count <= 2) return 1;
  if (count <= 5) return 2;
  return 3;
}

function buildWeekDays(
  weekAnchor: string,
  today: string,
  selectedDate: string,
  activityByDate?: Record<string, number>,
): CalendarDay[] {
  const { start } = weekBoundsMondaySunday(weekAnchor);
  const out: CalendarDay[] = [];
  for (let i = 0; i < 7; i += 1) {
    const localDate = addDays(start, i);
    const dt = new Date(`${localDate}T12:00:00Z`);
    const weekdayLabel = dt.toLocaleDateString('fr-FR', { weekday: 'narrow', timeZone: 'UTC' }).replace('.', '');
    const dom = Number(localDate.split('-')[2]);
    const count = activityByDate?.[localDate] ?? 0;
    const isFuture = localDate > today;
    const isToday = localDate === today;
    const selected = localDate === selectedDate;
    let visual: CalendarDay['visual'] = 'no_data';
    if (isFuture) visual = 'future';
    else if (count > 0) visual = 'activity';
    else visual = 'empty';
    out.push({
      localDate,
      weekdayLabel,
      dayOfMonth: dom,
      visual,
      activityLevel: activityLevel(count),
      selected,
      isToday,
      accessibilityLabel: `${weekdayLabel} ${dom}, ${count > 0 ? `${count} événement(s)` : isFuture ? 'à venir' : 'sans activité enregistrée'}`,
    });
  }
  return out;
}

export function MasterpieceWeekCalendar({
  today,
  weekAnchor,
  selectedDate,
  onSelectDate,
  activityByDate,
  testID = 'journal-week-calendar',
}: Props) {
  const semantic = useMasterpieceSemanticTokens();
  const { width: windowW } = useWindowDimensions();
  const gap = 4;
  const rowPad = 2;
  const cellWidth = Math.max(36, Math.floor((windowW - 34 - rowPad * 2 - gap * 6) / 7));
  const fitWithoutScroll = cellWidth * 7 + gap * 6 + rowPad * 2 <= windowW - 24;
  const days = buildWeekDays(weekAnchor, today, selectedDate, activityByDate);
  const styles = useThemedStyles(() => ({
    row: {
      flexDirection: 'row',
      gap,
      marginVertical: spacing.sm,
      paddingHorizontal: rowPad,
      width: fitWithoutScroll ? '100%' : undefined,
    },
    cell: {
      width: fitWithoutScroll ? undefined : cellWidth,
      flex: fitWithoutScroll ? 1 : undefined,
      flexShrink: 0,
      minWidth: fitWithoutScroll ? 34 : cellWidth,
      alignItems: 'center',
      paddingVertical: spacing.xs,
      paddingHorizontal: 2,
      borderRadius: 10,
      borderWidth: 1,
      borderColor: semantic.border.subtle,
      minHeight: 56,
      backgroundColor: semantic.surface.card,
    },
    cellSelected: { borderColor: semantic.accent.interactive, backgroundColor: semantic.surface.inset },
    cellToday: { borderColor: semantic.feedback.success },
    dow: {
      ...typography.caption,
      fontSize: 9,
      color: semantic.text.secondary,
      textAlign: 'center' as const,
      width: '100%',
    },
    num: { ...typography.caption, color: semantic.text.primary, fontWeight: '800', marginTop: 2 },
    dot: { marginTop: 4, borderRadius: 4, backgroundColor: semantic.accent.reward },
  }));

  const dayCells = (
    <>
      {days.map((d) => {
        const dotW = d.activityLevel === 0 ? 0 : 6 + d.activityLevel * 2;
        return (
          <Pressable
            key={d.localDate}
            accessibilityRole="tab"
            accessibilityState={{ selected: d.selected }}
            accessibilityLabel={d.accessibilityLabel}
            onPress={() => onSelectDate(d.localDate)}
            style={[styles.cell, d.selected && styles.cellSelected, d.isToday && styles.cellToday]}
          >
            <Text style={styles.dow} numberOfLines={1}>
              {d.weekdayLabel}
            </Text>
            <Text style={styles.num}>{d.dayOfMonth}</Text>
            {dotW > 0 ? <View style={[styles.dot, { width: dotW, height: dotW }]} /> : null}
          </Pressable>
        );
      })}
    </>
  );

  if (fitWithoutScroll) {
    return (
      <View accessibilityRole="tablist" testID={testID} style={styles.row}>
        {dayCells}
      </View>
    );
  }

  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      accessibilityRole="tablist"
      testID={testID}
      contentContainerStyle={styles.row}
    >
      {dayCells}
    </ScrollView>
  );
}