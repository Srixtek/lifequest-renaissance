import { useCallback, useEffect, useState } from 'react';
import { Text, View } from 'react-native';
import { MonthlyCalendar } from './MonthlyCalendar';
import { spacing, typography, useThemedStyles } from './theme';
import type { BilanDayVisual, BilanMonthDay } from '@/src/domain/services/bilanAnalyticsService';
import { datesInMonth, parseYearMonth } from '@/src/domain/rules/bilanCalendar';
import { getDb } from '@/src/data/db/client';
import { aggregateByDate } from '@/src/data/db/repositories/alcoholRepo';
import { alcoholLogicalDate } from '@/src/domain/rules/alcohol';

type LoadDayVisuals = (start: string, end: string) => Promise<Record<string, BilanDayVisual>>;

type Props = {
  today: string;
  title?: string;
  loadDayVisuals: LoadDayVisuals;
  accentColor?: string;
};

function monthDaysFromMap(year: number, month: number, byDate: Record<string, BilanDayVisual>): BilanMonthDay[] {
  return datesInMonth(year, month).map((localDate) => ({
    localDate,
    visual: byDate[localDate] ?? 'unknown',
  }));
}

/** Calendrier mensuel partagé pour les trackers vie réelle. */
export function TrackerMonthCalendarSection({ today, title = 'Calendrier du mois', loadDayVisuals, accentColor }: Props) {
  const { year: todayY, month: todayM } = parseYearMonth(today);
  const [year, setYear] = useState(todayY);
  const [month, setMonth] = useState(todayM);
  const [selectedDate, setSelectedDate] = useState(today);
  const [days, setDays] = useState<BilanMonthDay[]>([]);
  const styles = useThemedStyles((colors) => ({
    title: { ...typography.subtitle, color: colors.ink, marginBottom: spacing.xs },
  }));

  const reload = useCallback(
    async (y: number, m: number) => {
      const grid = datesInMonth(y, m);
      const start = grid[0]!;
      const end = grid[grid.length - 1]!;
      const visuals = await loadDayVisuals(start, end);
      setDays(monthDaysFromMap(y, m, visuals));
    },
    [loadDayVisuals],
  );

  useEffect(() => {
    void reload(year, month);
  }, [year, month, reload]);

  const onMonthChange = useCallback(
    (y: number, m: number) => {
      setYear(y);
      setMonth(m);
    },
    [],
  );

  return (
    <View>
      <Text style={styles.title}>{title}</Text>
      <MonthlyCalendar
        year={year}
        month={month}
        today={today}
        selectedDate={selectedDate}
        days={days}
        accentColor={accentColor}
        onSelectDate={setSelectedDate}
        onMonthChange={onMonthChange}
      />
    </View>
  );
}

export async function diversMonthVisuals(start: string, end: string): Promise<Record<string, BilanDayVisual>> {
  const db = await getDb();
  const rows = await db.getAllAsync<{ local_date: string; n: number }>(
    `SELECT local_date, COUNT(*) AS n FROM divers_completions
     WHERE status = 'active' AND local_date >= ? AND local_date <= ?
     GROUP BY local_date`,
    start,
    end,
  );
  const out: Record<string, BilanDayVisual> = {};
  for (const r of rows) out[r.local_date] = Number(r.n) > 0 ? 'success' : 'unknown';
  return out;
}

export async function alcoholMonthVisuals(start: string, end: string): Promise<Record<string, BilanDayVisual>> {
  const db = await getDb();
  const rows = await aggregateByDate(db, start, end);
  const zeros = await db.getAllAsync<{ local_date: string }>(
    `SELECT local_date FROM alcohol_zero_days
     WHERE revoked_at IS NULL AND local_date >= ? AND local_date <= ?`,
    start,
    end,
  );
  const out: Record<string, BilanDayVisual> = {};
  for (const z of zeros) out[z.local_date] = 'observation';
  for (const r of rows) {
    out[r.localDate] = r.totalMg > 0 ? 'partial' : 'success';
  }
  return out;
}

export async function screenFreeMonthVisuals(
  start: string,
  end: string,
  timeZone?: string,
  dayStartHour = 4,
): Promise<Record<string, BilanDayVisual>> {
  const db = await getDb();
  const rows = await db.getAllAsync<{ ended_utc: string }>(
    `SELECT ended_utc FROM challenge_sessions
     WHERE type = 'no_screen' AND state = 'completed' AND user_confirmed = 1 AND ended_utc IS NOT NULL`,
  );
  const out: Record<string, BilanDayVisual> = {};
  for (const r of rows) {
    const day = alcoholLogicalDate(new Date(r.ended_utc), timeZone, dayStartHour);
    if (day < start || day > end) continue;
    out[day] = 'success';
  }
  return out;
}