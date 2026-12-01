import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { Text, View } from 'react-native';
import { MonthlyCalendar } from './MonthlyCalendar';
import { spacing, typography, useThemedStyles } from './theme';
import type { BilanDayVisual, BilanMonthDay } from '@/src/domain/services/bilanAnalyticsService';
import { datesInMonth, parseYearMonth } from '@/src/domain/rules/bilanCalendar';
import { getDb } from '@/src/data/db/client';
import { aggregateByDate } from '@/src/data/db/repositories/alcoholRepo';
import { alcoholLogicalDate } from '@/src/domain/rules/alcohol';
import * as profileRepo from '@/src/data/db/repositories/profileRepo';
import { addDays } from '@/src/domain/rules/dates';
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

export async function sportMonthVisuals(start: string, end: string): Promise<Record<string, BilanDayVisual>> {
  const db = await getDb();
  const rows = await db.getAllAsync<{ local_date: string; achieved: number; total: number }>(
    `SELECT local_date,
            SUM(CASE WHEN outcome = 'achieved' THEN 1 ELSE 0 END) AS achieved,
            COUNT(*) AS total
     FROM sport_sessions
     WHERE status = 'active' AND local_date >= ? AND local_date <= ?
     GROUP BY local_date`,
    start,
    end,
  );
  const out: Record<string, BilanDayVisual> = {};
  for (const r of rows) {
    const achieved = Number(r.achieved);
    const total = Number(r.total);
    out[r.local_date] = achieved === total && total > 0 ? 'success' : achieved > 0 ? 'partial' : 'fail';
  }
  return out;
}

async function abstinenceMonthVisuals(
  table: 'vape_main_sessions' | 'porn_main_sessions',
  relapseReason: string,
  start: string,
  end: string,
): Promise<Record<string, BilanDayVisual>> {
  const db = await getDb();
  const profile = await profileRepo.getProfile(db);
  const tz = profile?.timezone ?? undefined;
  const dayStartHour = profile?.dayStartHour ?? 4;
  const rows = await db.getAllAsync<{ ended_at: string | null; started_at: string; end_reason: string | null; status: string }>(
    `SELECT ended_at, started_at, end_reason, status FROM ${table} WHERE status IN ('closed', 'voided')`,
  );
  const out: Record<string, BilanDayVisual> = {};
  for (const s of rows) {
    const anchor = s.ended_at ?? s.started_at;
    const day = alcoholLogicalDate(new Date(anchor), tz, dayStartHour);
    if (day < start || day > end) continue;
    if (s.end_reason === relapseReason) {
      out[day] = 'fail';
      continue;
    }
    if (s.status === 'closed') {
      const prev = out[day];
      if (prev !== 'fail') out[day] = 'success';
    }
  }
  return out;
}

export async function vapeMonthVisuals(start: string, end: string): Promise<Record<string, BilanDayVisual>> {
  return abstinenceMonthVisuals('vape_main_sessions', 'vaped', start, end);
}

export async function pornMonthVisuals(start: string, end: string): Promise<Record<string, BilanDayVisual>> {
  return abstinenceMonthVisuals('porn_main_sessions', 'relapsed', start, end);
}

export async function screenFreeMonthVisuals(
  start: string,
  end: string,
  timeZone?: string,
  dayStartHour = 4,
): Promise<Record<string, BilanDayVisual>> {
  const db = await getDb();
  const lo = addDays(start, -1);
  const hi = addDays(end, 2);
  const rows = await db.getAllAsync<{ ended_utc: string; user_confirmed: number; duration_sec: number | null; state: string }>(
    `SELECT ended_utc, user_confirmed, duration_sec, state FROM challenge_sessions
     WHERE type = 'no_screen' AND state IN ('completed', 'interrupted')
       AND ended_utc IS NOT NULL AND substr(ended_utc, 1, 10) >= ? AND substr(ended_utc, 1, 10) <= ?`,
    lo,
    hi,
  );
  const out: Record<string, BilanDayVisual> = {};
  for (const r of rows) {
    const day = alcoholLogicalDate(new Date(r.ended_utc), timeZone, dayStartHour);
    if (day < start || day > end) continue;
    const validated = r.state === 'completed' && r.user_confirmed === 1;
    out[day] = validated ? 'success' : 'partial';
  }
  return out;
}