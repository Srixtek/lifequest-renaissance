import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { View } from 'react-native';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { Body, Button, TabScrollView } from '@/src/design-system/ui';
import { MasterpieceField } from '@/src/design-system/masterpiece/MasterpieceField';
import { TabWalletTitleBar } from '@/src/design-system/ux/TabWalletTitleBar';
import { spacing, useThemedStyles } from '@/src/design-system/theme';
import { getDb } from '@/src/data/db/client';
import { addJournalEntry, deleteJournalEntry, updateJournalEntry } from '@/src/domain/services/toolsService';
import { flushLifestyleAchievementEvaluation } from '@/src/domain/services/lifestyleAchievementEvalSchedule';
import { useAppStore } from '@/src/state/appStore';
import { LIFESTYLE_PRODUCT } from '@/src/config/lifestyleProduct';
import {
  isLifestyleQaGateRestoreEnabled,
  QA_U1_JOURNAL_SEED_BODY,
  stashQaJournalCommitBody,
  takeQaJournalCommitBody,
} from '@/src/config/lifestyleQaGate';
import {
  aggregateJournalActivityCounts,
  aggregateJournalDaySummary,
  aggregateJournalDayTimeline,
  DEFAULT_JOURNAL_DAY_FILTERS,
  type JournalDayFilters,
  type JournalDaySummary,
  type JournalTimelineEvent,
} from '@/src/domain/services/journalDayAggregateService';
import { addDays } from '@/src/domain/rules/dates';
import { formatShortWeekRangeFr, weekBoundsMondaySunday } from '@/src/domain/rules/weeklyTracking';
import { lastDayOfMonth, monthTitleFr, parseYearMonth, shiftMonth } from '@/src/domain/rules/bilanCalendar';
import {
  CalendarLegend,
  CalendarNavigation,
  DaySummary,
  MasterpieceMonthCalendar,
  MasterpieceWeekCalendar,
} from '@/src/design-system/masterpiece/calendar';
import { MasterpieceFilterChip } from '@/src/design-system/masterpiece/MasterpieceFilterChip';
import { MasterpieceSectionHeader } from '@/src/design-system/masterpiece/MasterpieceSectionHeader';
import { useMasterpieceSemanticTokens } from '@/src/design-system/masterpiece/semanticTokens';
import { JournalTimeline } from '@/src/design-system/masterpiece/journal/JournalTimeline';
import { JournalNoteSheet } from '@/src/design-system/masterpiece/journal/JournalNoteSheet';
import { JournalFiltersSheet } from '@/src/design-system/masterpiece/journal/JournalFiltersSheet';
import { BookOpen } from 'lucide-react-native';

function countActiveFilters(filters: JournalDayFilters): number {
  return Object.values(filters).filter(Boolean).length;
}

export default function JournalTabScreen() {
  const today = useAppStore((s) => s.today);
  const recoveryBlocked = useAppStore((s) => s.recoveryBlocked);
  const refresh = useAppStore((s) => s.refresh);
  const semantic = useMasterpieceSemanticTokens();
  const styles = useThemedStyles(() => ({
    modeRow: { flexDirection: 'row', gap: spacing.xs, marginBottom: spacing.sm },
    muted: { color: semantic.text.secondary },
    ack: { marginTop: spacing.sm },
  }));

  const [selectedDate, setSelectedDate] = useState(today);
  const [weekStart, setWeekStart] = useState(() => weekBoundsMondaySunday(today ?? '2020-01-01').start);
  const [viewMode, setViewMode] = useState<'week' | 'month'>('week');
  const [monthYear, setMonthYear] = useState(() => parseYearMonth(today ?? '2020-01-01'));
  const [search, setSearch] = useState('');
  const [filters, setFilters] = useState<JournalDayFilters>(DEFAULT_JOURNAL_DAY_FILTERS);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [noteOpen, setNoteOpen] = useState(false);
  const [noteEditId, setNoteEditId] = useState<string | null>(null);
  const [noteInitial, setNoteInitial] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  const [timeline, setTimeline] = useState<JournalTimelineEvent[]>([]);
  const [summary, setSummary] = useState<JournalDaySummary | null>(null);
  const [activityByDate, setActivityByDate] = useState<Record<string, number>>({});
  const daySeq = useRef(0);
  const markerSeq = useRef(0);
  /** Évite double-commit du même corps (deep link répété) ; autorise un autre qaBody dans la même session. */
  const qaJournalCommittedBody = useRef<string | null>(null);
  const qaJournalCommitInFlight = useRef(false);
  const params = useLocalSearchParams<{
    qaJournalCommit?: string | string[];
    qaBody?: string | string[];
    focusDate?: string | string[];
  }>();

  useEffect(() => {
    if (!today) return;
    setSelectedDate(today);
    setWeekStart(weekBoundsMondaySunday(today).start);
    setMonthYear(parseYearMonth(today));
  }, [today]);

  useEffect(() => {
    const raw = params.focusDate;
    const d = Array.isArray(raw) ? raw[0] : raw;
    if (!d || !/^\d{4}-\d{2}-\d{2}$/.test(d)) return;
    setSelectedDate(d);
    setViewMode('month');
    setMonthYear(parseYearMonth(d));
    setWeekStart(weekBoundsMondaySunday(d).start);
  }, [params.focusDate]);

  useEffect(() => {
    const { start, end } = weekBoundsMondaySunday(weekStart);
    if (selectedDate < start || selectedDate > end) {
      setWeekStart(weekBoundsMondaySunday(selectedDate).start);
    }
  }, [selectedDate, weekStart]);

  const rangeForMarkers = useMemo(() => {
    if (viewMode === 'week') {
      const { start, end } = weekBoundsMondaySunday(weekStart);
      return { start, end };
    }
    const { year: y, month: m } = monthYear;
    const start = `${y}-${String(m).padStart(2, '0')}-01`;
    const end = lastDayOfMonth(y, m);
    return { start, end };
  }, [viewMode, weekStart, monthYear]);

  const reloadDay = useCallback(async () => {
    if (!LIFESTYLE_PRODUCT || !selectedDate) return;
    const seq = ++daySeq.current;
    const db = await getDb();
    const [tl, sum] = await Promise.all([
      aggregateJournalDayTimeline(db, selectedDate, filters),
      aggregateJournalDaySummary(db, selectedDate, filters),
    ]);
    if (seq !== daySeq.current) return;
    setTimeline(tl);
    setSummary(sum);
  }, [selectedDate, filters]);

  const reloadMarkers = useCallback(async () => {
    if (!LIFESTYLE_PRODUCT || !rangeForMarkers.start) return;
    const seq = ++markerSeq.current;
    const db = await getDb();
    const counts = await aggregateJournalActivityCounts(
      db,
      rangeForMarkers.start,
      rangeForMarkers.end,
      filters,
    );
    if (seq !== markerSeq.current) return;
    setActivityByDate(counts);
  }, [rangeForMarkers, filters]);

  useFocusEffect(
    useCallback(() => {
      void reloadDay();
      void reloadMarkers();
    }, [reloadDay, reloadMarkers]),
  );

  useEffect(() => {
    void reloadDay();
  }, [reloadDay]);

  useEffect(() => {
    void reloadMarkers();
  }, [reloadMarkers]);

  const filteredTimeline = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return timeline;
    return timeline.filter(
      (e) => e.title.toLowerCase().includes(q) || (e.subtitle ?? '').toLowerCase().includes(q),
    );
  }, [timeline, search]);

  const weekTitle = useMemo(() => {
    const { start, end } = weekBoundsMondaySunday(weekStart);
    return formatShortWeekRangeFr(start, end);
  }, [weekStart]);

  const saveNote = useCallback(
    async (text: string): Promise<boolean> => {
      if (recoveryBlocked) {
        setMsg('Écriture bloquée — journal de restauration illisible.');
        return false;
      }
      const dayKey = selectedDate ?? today;
      if (!dayKey) {
        setMsg('Date du journal indisponible.');
        return false;
      }
      const bodyText = text.trim().replace(/,+$/g, '');
      if (!bodyText) {
        setMsg('Saisissez une note avant d’enregistrer.');
        return false;
      }
      setBusy(true);
      try {
        const db = await getDb();
        if (noteEditId) await updateJournalEntry(db, noteEditId, bodyText);
        else await addJournalEntry(db, dayKey, bodyText, null);
        await flushLifestyleAchievementEvaluation(db);
        await refresh();
        setNoteEditId(null);
        setMsg('Entrée enregistrée.');
        await reloadDay();
        await reloadMarkers();
        return true;
      } finally {
        setBusy(false);
      }
    },
    [recoveryBlocked, selectedDate, today, noteEditId, refresh, reloadDay, reloadMarkers],
  );

  const qaU1SeedPresent = useMemo(() => {
    if (!isLifestyleQaGateRestoreEnabled() || !today || selectedDate !== today) return false;
    return filteredTimeline.some(
      (e) => e.kind === 'note' && (e.subtitle ?? '').trim() === QA_U1_JOURNAL_SEED_BODY,
    );
  }, [filteredTimeline, selectedDate, today]);

  const tryQaJournalCommit = useCallback(async () => {
    if (qaJournalCommitInFlight.current) return;
    if (!LIFESTYLE_PRODUCT || !isLifestyleQaGateRestoreEnabled() || !today) {
      return;
    }
    const flag = Array.isArray(params.qaJournalCommit) ? params.qaJournalCommit[0] : params.qaJournalCommit;
    const rawParam = Array.isArray(params.qaBody) ? params.qaBody[0] : params.qaBody;
    const fromParams =
      flag === '1' && rawParam ? decodeURIComponent(String(rawParam).replace(/\+/g, ' ')) : null;
    const stashed = takeQaJournalCommitBody();
    const decoded = fromParams ?? stashed;
    if (!decoded) return;
    const bodyText = decoded.trim().replace(/,+$/g, '');
    if (!bodyText || qaJournalCommittedBody.current === bodyText) return;
    if (
      filteredTimeline.some(
        (e) => e.kind === 'note' && (e.subtitle ?? '').trim() === bodyText,
      )
    ) {
      qaJournalCommittedBody.current = bodyText;
      router.setParams({ qaJournalCommit: undefined, qaBody: undefined } as Record<string, undefined>);
      return;
    }
    qaJournalCommitInFlight.current = true;
    setNoteOpen(false);
    try {
      const ok = await saveNote(bodyText);
      if (!ok) {
        stashQaJournalCommitBody(bodyText);
        return;
      }
      qaJournalCommittedBody.current = bodyText;
      router.setParams({ qaJournalCommit: undefined, qaBody: undefined } as Record<string, undefined>);
    } finally {
      qaJournalCommitInFlight.current = false;
    }
  }, [today, params.qaJournalCommit, params.qaBody, saveNote, filteredTimeline, router]);

  useFocusEffect(
    useCallback(() => {
      void tryQaJournalCommit();
    }, [tryQaJournalCommit]),
  );

  useEffect(() => {
    void tryQaJournalCommit();
  }, [params.qaJournalCommit, params.qaBody, today, tryQaJournalCommit]);

  const deleteNote = async () => {
    if (!noteEditId) return;
    setBusy(true);
    try {
      const db = await getDb();
      await deleteJournalEntry(db, noteEditId);
      await refresh();
      setNoteOpen(false);
      setNoteEditId(null);
      setMsg('Note supprimée.');
      await reloadDay();
      await reloadMarkers();
    } finally {
      setBusy(false);
    }
  };

  return (
    <TabScrollView header={<TabWalletTitleBar title="Journal" />}>
      {LIFESTYLE_PRODUCT ? (
        <>
          <MasterpieceSectionHeader title="Chronologie" subtitle="Semaine · mois · journée" icon={BookOpen} />
          <View style={styles.modeRow}>
            <MasterpieceFilterChip
              label="Semaine"
              selected={viewMode === 'week'}
              onPress={() => setViewMode('week')}
              testID="journal-view-week"
            />
            <MasterpieceFilterChip
              label="Mois"
              selected={viewMode === 'month'}
              onPress={() => setViewMode('month')}
              testID="journal-view-month"
            />
            <MasterpieceFilterChip
              label={`Filtres (${countActiveFilters(filters)})`}
              selected={filtersOpen}
              onPress={() => setFiltersOpen(true)}
              testID="journal-filters-open"
            />
          </View>

          {viewMode === 'week' ? (
            <>
              <CalendarNavigation
                title={weekTitle}
                onPrevious={() => setWeekStart((w) => addDays(w, -7))}
                onNext={() => setWeekStart((w) => addDays(w, 7))}
                onToday={() => today && (setSelectedDate(today), setWeekStart(weekBoundsMondaySunday(today).start))}
                testID="journal-week-nav"
              />
              <MasterpieceWeekCalendar
                today={today ?? selectedDate}
                weekAnchor={weekStart}
                selectedDate={selectedDate}
                onSelectDate={setSelectedDate}
                activityByDate={activityByDate}
              />
            </>
          ) : (
            <>
              <CalendarNavigation
                title={monthTitleFr(monthYear.year, monthYear.month)}
                onPrevious={() => setMonthYear((m) => shiftMonth(m.year, m.month, -1))}
                onNext={() => setMonthYear((m) => shiftMonth(m.year, m.month, 1))}
                onToday={() => today && (setSelectedDate(today), setMonthYear(parseYearMonth(today)))}
                testID="journal-month-nav"
              />
              <MasterpieceMonthCalendar
                year={monthYear.year}
                month={monthYear.month}
                today={today ?? selectedDate}
                selectedDate={selectedDate}
                activityByDate={activityByDate}
                onSelectDate={(d) => {
                  setSelectedDate(d);
                  setMonthYear(parseYearMonth(d));
                }}
              />
            </>
          )}
          <CalendarLegend />

          {summary ? <DaySummary localDate={selectedDate} summary={summary} /> : null}

          <MasterpieceField
            testID="journal-day-search"
            value={search}
            onChangeText={setSearch}
            placeholder="Rechercher dans la journée…"
          />
          <JournalTimeline events={filteredTimeline} />
          {qaU1SeedPresent ? (
            <View testID="lifestyle-journal-qa-u1-seed-present" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" />
          ) : null}

          <View style={{ height: spacing.md }} />
          <Button
            label="Ajouter une note"
            testID="lifestyle-journal-add-note"
            onPress={() => {
              setNoteEditId(null);
              setNoteInitial('');
              setNoteOpen(true);
            }}
          />
          {msg ? (
            <View style={styles.ack}>
              <Body muted testID="lifestyle-journal-save-ack">
                {msg}
              </Body>
            </View>
          ) : null}
        </>
      ) : (
        <Body muted>Chronologie Lifestyle : onglet actif uniquement en produit Lifestyle.</Body>
      )}

      <JournalNoteSheet
        visible={noteOpen}
        localDate={selectedDate}
        busy={busy}
        initialBody={noteInitial}
        editId={noteEditId}
        onClose={() => setNoteOpen(false)}
        onSave={saveNote}
        onDelete={noteEditId ? deleteNote : undefined}
      />
      <JournalFiltersSheet
        visible={filtersOpen}
        filters={filters}
        activeCount={countActiveFilters(filters)}
        onChange={setFilters}
        onClose={() => setFiltersOpen(false)}
      />
    </TabScrollView>
  );
}