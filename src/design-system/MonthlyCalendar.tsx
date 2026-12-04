import React, { useMemo } from 'react';
import { Pressable, Text, View, StyleSheet } from 'react-native';
import {
  buildMonthGrid,
  monthTitleFr,
  shiftMonth,
  weekdayLabels,
  parseYearMonth,
} from '@/src/domain/rules/bilanCalendar';
import type { BilanDayVisual, BilanMonthDay } from '@/src/domain/services/bilanAnalyticsService';
import { bilanDayAccessibilityLabel } from '@/src/domain/rules/bilanDayVisualA11y';
import { colors, spacing, useColors } from './theme';

type Props = {
  year: number;
  month: number;
  today: string;
  selectedDate: string;
  days: BilanMonthDay[];
  accentColor?: string;
  onSelectDate: (localDate: string) => void;
  onMonthChange: (year: number, month: number) => void;
};

export function MonthlyCalendar({
  year,
  month,
  today,
  selectedDate,
  days,
  accentColor,
  onSelectDate,
  onMonthChange,
}: Props) {
  const palette = useColors();
  const visualFill = useMemo<Record<BilanDayVisual, string>>(
    () => ({
      future: palette.bgElevated,
      unknown: palette.line,
      success: palette.success,
      partial: palette.warn,
      fail: palette.danger,
      paused: palette.muted,
      neutral: palette.bgElevated,
      observation: palette.emeraldBright,
    }),
    [palette],
  );
  const grid = buildMonthGrid(year, month);
  const byDate = new Map(days.map((d) => [d.localDate, d.visual]));
  const { year: ty, month: tm } = parseYearMonth(today);
  const isCurrentMonth = ty === year && tm === month;

  return (
    <View style={styles.wrap}>
      <View style={styles.nav}>
        <Pressable
          accessibilityRole="button"
          onPress={() => {
            const n = shiftMonth(year, month, -1);
            onMonthChange(n.year, n.month);
          }}
          style={styles.navBtn}
        >
          <Text style={styles.navTxt}>‹</Text>
        </Pressable>
        <Text style={styles.title}>{monthTitleFr(year, month)}</Text>
        <Pressable
          accessibilityRole="button"
          onPress={() => {
            const n = shiftMonth(year, month, 1);
            onMonthChange(n.year, n.month);
          }}
          style={styles.navBtn}
        >
          <Text style={styles.navTxt}>›</Text>
        </Pressable>
      </View>
      {!isCurrentMonth ? (
        <Pressable
          accessibilityRole="button"
          onPress={() => onMonthChange(ty, tm)}
          style={styles.backToday}
        >
          <Text style={[styles.backTodayTxt, accentColor ? { color: accentColor } : null]}>Revenir au mois en cours</Text>
        </Pressable>
      ) : null}

      <View style={styles.weekHead}>
        {weekdayLabels().map((w) => (
          <Text key={w} style={styles.weekLabel}>
            {w}
          </Text>
        ))}
      </View>

      <View style={styles.grid}>
        {grid.map((cell, idx) => {
          if (cell.kind === 'padding' || !cell.localDate) {
            return <View key={`pad-${idx}`} style={styles.cell} />;
          }
          const date = cell.localDate;
          const visual = byDate.get(date) ?? 'unknown';
          const isToday = date === today;
          const isSelected = date === selectedDate;
          const dayNum = Number(date.slice(8, 10));
          return (
            <Pressable
              key={date}
              accessibilityRole="button"
              accessibilityLabel={bilanDayAccessibilityLabel(date, visual, isToday, isSelected)}
              accessibilityState={{ selected: isSelected }}
              onPress={() => onSelectDate(date)}
              style={[
                styles.cell,
                styles.dayCell,
                { backgroundColor: visualFill[visual] },
                isToday ? styles.todayRing : null,
                isSelected ? [styles.selectedRing, accentColor ? { borderColor: accentColor } : null] : null,
              ]}
            >
              <Text style={[styles.dayNum, visual === 'neutral' || visual === 'unknown' ? styles.dayNumInk : styles.dayNumLight]}>
                {dayNum}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { marginTop: spacing.sm },
  nav: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: spacing.xs },
  navBtn: { padding: spacing.xs, minWidth: 36, alignItems: 'center' },
  navTxt: { color: colors.ink, fontSize: 22, fontWeight: '600' },
  title: { color: colors.ink, fontWeight: '700', fontSize: 16, textTransform: 'capitalize' },
  backToday: { alignSelf: 'flex-start', marginBottom: spacing.xs },
  backTodayTxt: { color: colors.ember, fontSize: 13, fontWeight: '600' },
  weekHead: { flexDirection: 'row', marginBottom: 4 },
  weekLabel: { flex: 1, textAlign: 'center', color: colors.muted, fontSize: 11, fontWeight: '600' },
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  cell: { width: `${100 / 7}%`, aspectRatio: 1, padding: 2 },
  dayCell: { borderRadius: 8, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: 'transparent' },
  dayNum: { fontSize: 13, fontWeight: '700' },
  dayNumInk: { color: colors.ink },
  dayNumLight: { color: '#fff' },
  todayRing: { borderColor: colors.ink, borderWidth: 2 },
  selectedRing: { borderColor: colors.ember, borderWidth: 2 },
});