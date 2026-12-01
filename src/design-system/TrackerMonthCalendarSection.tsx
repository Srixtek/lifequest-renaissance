import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { Text, View } from 'react-native';
import { MonthlyCalendar } from './MonthlyCalendar';
import { spacing, typography, useThemedStyles } from './theme';
import type { BilanDayVisual, BilanMonthDay } from '@/src/domain/services/bilanAnalyticsService';
import { datesInMonth, parseYearMonth } from '@/src/domain/rules/bilanCalendar';
import { getDb } from '@/src/data/db/client';
import * as profileRepo from '@/src/data/db/repositories/profileRepo';
import {
  alcoholMonthVisualsForDb,
  diversMonthVisualsForDb,
  pornMonthVisualsForDb,
  screenFreeMonthVisualsForDb,
  sportMonthVisualsForDb,
  vapeMonthVisualsForDb,
} from '@/src/domain/services/trackerMonthVisualsService';
import { Body } from './ui';

type LoadDayVisuals = (start: string, end: string) => Promise<Record<string, BilanDayVisual>>;

type Props = {
  today: string;
  title?: string;
  loadDayVisuals: LoadDayVisuals;
  accentColor?: string;
  /** Incrémenter pour forcer un rechargement après validation/annulation. */
  refreshToken?: number | string;
  selectedDate?: string;
  onSelectDate?: (date: string) => void;
  renderDayDetail?: (date: string) => ReactNode;
};

function monthDaysFromMap(year: number, month: number, byDate: Record<string, BilanDayVisual>): BilanMonthDay[] {
  return datesInMonth(year, month).map((localDate) => ({
    localDate,
    visual: byDate[localDate] ?? 'unknown',
  }));
}

/** Calendrier mensuel partagé pour les trackers vie réelle. */
export function TrackerMonthCalendarSection({
  today,
  title = 'Calendrier du mois',
  loadDayVisuals,
  accentColor,
  refreshToken,
  selectedDate: controlledSelected,
  onSelectDate,
  renderDayDetail,
}: Props) {
  const { year: todayY, month: todayM } = parseYearMonth(today);
  const [year, setYear] = useState(todayY);
  const [month, setMonth] = useState(todayM);
  const [internalSelected, setInternalSelected] = useState(today);
  const selectedDate = controlledSelected ?? internalSelected;
  const [days, setDays] = useState<BilanMonthDay[]>([]);
  const [loadState, setLoadState] = useState<'idle' | 'loading' | 'error'>('idle');
  const genRef = useRef(0);
  const styles = useThemedStyles((colors) => ({
    title: { ...typography.subtitle, color: colors.ink, marginBottom: spacing.xs },
    err: { ...typography.caption, color: colors.ember, marginTop: spacing.xs },
  }));

  const reload = useCallback(
    async (y: number, m: number) => {
      const gen = ++genRef.current;
      setLoadState('loading');
      const grid = datesInMonth(y, m);
      const start = grid[0]!;
      const end = grid[grid.length - 1]!;
      try {
        const visuals = await loadDayVisuals(start, end);
        if (gen !== genRef.current) return;
        setDays(monthDaysFromMap(y, m, visuals));
        setLoadState('idle');
      } catch {
        if (gen !== genRef.current) return;
        setLoadState('error');
      }
    },
    [loadDayVisuals],
  );

  useEffect(() => {
    void reload(year, month);
  }, [year, month, reload, refreshToken]);

  const onMonthChange = useCallback((y: number, m: number) => {
    setYear(y);
    setMonth(m);
  }, []);

  const handleSelect = useCallback(
    (date: string) => {
      if (controlledSelected == null) setInternalSelected(date);
      onSelectDate?.(date);
    },
    [controlledSelected, onSelectDate],
  );

  return (
    <View>
      <Text style={styles.title}>{title}</Text>
      {loadState === 'loading' && days.length === 0 ? <Body muted>Chargement du calendrier…</Body> : null}
      {loadState === 'error' ? <Text style={styles.err}>Calendrier indisponible pour ce mois.</Text> : null}
      <MonthlyCalendar
        year={year}
        month={month}
        today={today}
        selectedDate={selectedDate}
        days={days}
        accentColor={accentColor}
        onSelectDate={handleSelect}
        onMonthChange={onMonthChange}
      />
      {renderDayDetail ? renderDayDetail(selectedDate) : null}
    </View>
  );
}

export async function diversMonthVisuals(start: string, end: string): Promise<Record<string, BilanDayVisual>> {
  return diversMonthVisualsForDb(await getDb(), start, end);
}

export async function alcoholMonthVisuals(start: string, end: string): Promise<Record<string, BilanDayVisual>> {
  return alcoholMonthVisualsForDb(await getDb(), start, end);
}

export async function sportMonthVisuals(start: string, end: string): Promise<Record<string, BilanDayVisual>> {
  return sportMonthVisualsForDb(await getDb(), start, end);
}

export async function vapeMonthVisuals(start: string, end: string): Promise<Record<string, BilanDayVisual>> {
  return vapeMonthVisualsForDb(await getDb(), start, end);
}

export async function pornMonthVisuals(start: string, end: string): Promise<Record<string, BilanDayVisual>> {
  return pornMonthVisualsForDb(await getDb(), start, end);
}

export async function screenFreeMonthVisuals(
  start: string,
  end: string,
  timeZone?: string,
  dayStartHour = 4,
): Promise<Record<string, BilanDayVisual>> {
  const db = await getDb();
  const profile = timeZone == null ? await profileRepo.getProfile(db) : null;
  const tz = timeZone ?? profile?.timezone ?? undefined;
  const dsh = dayStartHour ?? profile?.dayStartHour ?? 4;
  return screenFreeMonthVisualsForDb(db, start, end, tz, dsh);
}