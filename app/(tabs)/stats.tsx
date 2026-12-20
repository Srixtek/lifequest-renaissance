import { useCallback, useMemo, useState } from 'react';
import { View, Text } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { Body, Chip, TabScrollView } from '@/src/design-system/ui';
import { HabitCategoryIcon } from '@/src/design-system/HabitCategoryIcon';
import { MonthlyCalendar } from '@/src/design-system/MonthlyCalendar';
import { BilanRecordGrid } from '@/src/design-system/BilanRecordGrid';
import { BilanViewTabs } from '@/src/design-system/BilanCharts';
import {
  CalendarLegend,
  ChartCard,
  DistributionCard,
  KpiLines,
  PeriodCoverageBanner,
  PeriodSelector,
  StatCard,
} from '@/src/design-system/bilan/BilanStatsUi';
import { TabWalletTitleBar } from '@/src/design-system/ux/TabWalletTitleBar';
import { spacing, useColors, useThemedStyles } from '@/src/design-system/theme';
import { useAppStore } from '@/src/state/appStore';
import { LIFESTYLE_PRODUCT } from '@/src/config/lifestyleProduct';
import { masterpieceDaVariantFor } from '@/src/config/masterpieceVisualMode';
import { MasterpieceDaProvider } from '@/src/design-system/masterpiece/da/MasterpieceDaContext';
import { hautesTerresPilotCanvas } from '@/src/design-system/masterpiece/nocturne/nocturneSurfaces';
import { buildMasterpieceSemanticTokens } from '@/src/design-system/masterpiece/semanticTokens';
import { useThemeStore } from '@/src/state/themeStore';
import { SecondaryLink } from '@/src/design-system/ui';
import { MasterpieceFilterChip } from '@/src/design-system/masterpiece/MasterpieceFilterChip';
import { MasterpieceMetricTile } from '@/src/design-system/masterpiece/MasterpieceMetricTile';
import {
  useMasterpieceSemanticTokens,
  useMasterpieceThemedStyles,
} from '@/src/design-system/masterpiece/semanticTokens';
import { CalendarNavigation, DaySummary, MasterpieceMonthCalendar } from '@/src/design-system/masterpiece/calendar';
import { getDb } from '@/src/data/db/client';
import { HABIT_CATEGORIES, HABIT_CATEGORY_BY_ID } from '@/src/data/content/habitCategories';
import type { HabitCategoryId } from '@/src/domain/models/types';
import {
  bilanPeriodAnchor,
  getAlcoholStateDistributionPercents,
  getCategoryKpis,
  getDayActions,
  getMonthDayVisuals,
  getPornDayActions,
  periodRange,
  type BilanDayAction,
  type BilanKpiLine,
  type BilanMonthDay,
  type BilanPeriod,
} from '@/src/domain/services/bilanAnalyticsService';
import {
  BILAN_EXTRA_CATEGORIES,
  type BilanCategoryFilter,
  getBilanOverview,
  getBilanLifestyleOverview,
  getBilanRecords,
  getEvolutionSeries,
  evolutionSeriesUnit,
  defaultEvolutionMetric,
  BILAN_CATEGORY_EVOLUTION_METRICS,
  BILAN_EVOLUTION_METRIC_LABELS,
  type BilanEvolutionMetricId,
  getBilanPeriodOverviewKpis,
  getBilanPersonnelPeriodKpi,
  type BilanPeriodCategoryKpi,
  type BilanPersonnelPeriodKpi,
  getPornCategoryKpis,
  getPornMonthDayVisuals,
  type BilanOverviewLine,
  type BilanRecordLine,
  type BilanLifestyleOverviewLine,
} from '@/src/domain/services/bilanAdvancedService';
import { resolveBilanRange } from '@/src/domain/services/bilanPeriodService';
import {
  loadBilanHautesTerresSynth,
  type BilanHautesTerresSynth,
} from '@/src/domain/services/bilanHautesTerresSynthService';
import { MasterpieceBilanHautesTerresSynth } from '@/src/design-system/masterpiece/MasterpieceBilanHautesTerresSynth';
import { lastDayOfMonth, monthTitleFr, parseYearMonth, shiftMonth } from '@/src/domain/rules/bilanCalendar';
import { bilanChartUnitLabel } from '@/src/domain/services/bilanAnalyticsService';
import type { ChartBucket } from '@/src/domain/services/bilanAnalyticsService';
import {
  aggregateJournalActivityCounts,
  aggregateJournalDaySummary,
  DEFAULT_JOURNAL_DAY_FILTERS,
  type JournalDaySummary,
} from '@/src/domain/services/journalDayAggregateService';

type BilanViewTab = 'overview' | 'calendar' | 'category';

export default function StatsScreen() {
  const router = useRouter();
  const semantic = useMasterpieceSemanticTokens();
  const themeId = useThemeStore((s) => s.themeId);
  const pilotCanvasSemantic = useMemo(() => buildMasterpieceSemanticTokens(themeId), [themeId]);
  const daVariant = LIFESTYLE_PRODUCT ? masterpieceDaVariantFor('bilan') : 'atelier';
  const nocturneBg =
    daVariant === 'nocturne'
      ? { backgroundColor: hautesTerresPilotCanvas(pilotCanvasSemantic) }
      : undefined;
  const styles = useThemedStyles((colors) => ({
    kpiGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginTop: spacing.xs },
    section: { color: colors.ember, fontWeight: '700', marginTop: spacing.lg, marginBottom: spacing.sm },
    chipRow: { flexDirection: 'row', flexWrap: 'wrap', marginBottom: spacing.sm },
    card: {
      marginTop: spacing.sm,
      padding: spacing.md,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: colors.line,
      backgroundColor: colors.bgElevated,
    },
    cardTitle: { color: colors.ink, fontWeight: '700', marginBottom: 4 },
    kpiRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 4 },
    kpiVal: {
      color: colors.ink,
      fontWeight: '700',
      flexShrink: 1,
      textAlign: 'right',
      maxWidth: '58%',
    },
    actionRow: { flexDirection: 'row', gap: spacing.sm, marginBottom: spacing.sm, alignItems: 'flex-start' },
    actionSym: { fontSize: 18 },
    actionTitle: { color: colors.ink, fontWeight: '600' },
    catIconRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginBottom: spacing.md },
    catIconBtn: { alignItems: 'center', width: 56 },
    catIconLabel: { fontSize: 9, color: colors.muted, marginTop: 4, textAlign: 'center' },
  }));

  const mpStyles = useMasterpieceThemedStyles((colors, semantic) => ({
    kpiGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginTop: spacing.xs },
    section: { color: semantic.accent.interactive, fontWeight: '700', marginTop: spacing.lg, marginBottom: spacing.sm },
    chipRow: { flexDirection: 'row', flexWrap: 'wrap', marginBottom: spacing.sm },
    card: {
      marginTop: spacing.sm,
      padding: spacing.md,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: semantic.border.subtle,
      borderLeftWidth: 3,
      borderLeftColor: semantic.accent.interactive,
      backgroundColor: semantic.surface.elevated,
    },
    cardTitle: { color: semantic.text.primary, fontWeight: '700', marginBottom: 4 },
    kpiRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 4 },
    kpiVal: {
      color: semantic.text.primary,
      fontWeight: '700',
      flexShrink: 1,
      textAlign: 'right',
      maxWidth: '58%',
    },
    actionRow: { flexDirection: 'row', gap: spacing.sm, marginBottom: spacing.sm, alignItems: 'flex-start' },
    actionSym: { fontSize: 18 },
    actionTitle: { color: semantic.text.primary, fontWeight: '600' },
    catIconRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginBottom: spacing.md },
    catIconBtn: { alignItems: 'center', width: 56 },
    catIconLabel: { fontSize: 9, color: semantic.text.secondary, marginTop: 4, textAlign: 'center' },
  }));

  const s = LIFESTYLE_PRODUCT ? mpStyles : styles;

  const palette = useColors();
  const goals = useAppStore((st) => st.goals);
  const today = useAppStore((st) => st.today);
  const initialYm = parseYearMonth(today);

  const [viewTab, setViewTab] = useState<BilanViewTab>('overview');
  const [categoryFilter, setCategoryFilter] = useState<BilanCategoryFilter>(null);
  const [monthYear, setMonthYear] = useState(initialYm.year);
  const [month, setMonth] = useState(initialYm.month);
  const [selectedDate, setSelectedDate] = useState(today);
  const [period, setPeriod] = useState<BilanPeriod>(LIFESTYLE_PRODUCT ? '90d' : '30d');
  const [periodLabel, setPeriodLabel] = useState('');
  const [monthDays, setMonthDays] = useState<BilanMonthDay[]>([]);
  const [journalActivityByDate, setJournalActivityByDate] = useState<Record<string, number>>({});
  const [journalDaySummary, setJournalDaySummary] = useState<JournalDaySummary | null>(null);
  const [kpis, setKpis] = useState<BilanKpiLine[]>([]);
  const [dayActions, setDayActions] = useState<BilanDayAction[]>([]);
  const [overview, setOverview] = useState<BilanOverviewLine[]>([]);
  const [lifestyleOverview, setLifestyleOverview] = useState<BilanLifestyleOverviewLine[]>([]);
  const [records, setRecords] = useState<BilanRecordLine[]>([]);
  const [evolution, setEvolution] = useState<ChartBucket[]>([]);
  const [periodOverviewKpis, setPeriodOverviewKpis] = useState<BilanPeriodCategoryKpi[]>([]);
  const [personnelKpi, setPersonnelKpi] = useState<BilanPersonnelPeriodKpi | null>(null);
  const [evolutionMetric, setEvolutionMetric] = useState<BilanEvolutionMetricId | null>(null);
  const [alcoholDistSlices, setAlcoholDistSlices] = useState<Array<{ label: string; value: number; color: string }>>([]);
  const [hautesTerresSynth, setHautesTerresSynth] = useState<BilanHautesTerresSynth | null>(null);
  const [resolvedPeriodDays, setResolvedPeriodDays] = useState(0);

  const habitCategoryId: HabitCategoryId | null = categoryFilter;

  const accent = useMemo(() => {
    if (categoryFilter) return HABIT_CATEGORY_BY_ID[categoryFilter].color;
    return LIFESTYLE_PRODUCT ? semantic.accent.interactive : palette.ember;
  }, [categoryFilter, palette.ember, semantic.accent.interactive]);

  const periodAnchor = useMemo(
    () => bilanPeriodAnchor(period, monthYear, month, selectedDate),
    [period, monthYear, month, selectedDate],
  );

  const activeEvolutionMetric = useMemo((): BilanEvolutionMetricId => {
    if (evolutionMetric != null) return evolutionMetric;
    return defaultEvolutionMetric(categoryFilter);
  }, [categoryFilter, evolutionMetric]);

  const evolutionMetricChoices = useMemo((): BilanEvolutionMetricId[] => {
    if (categoryFilter == null) return ['real_actions'];
    return [...BILAN_CATEGORY_EVOLUTION_METRICS[categoryFilter]];
  }, [categoryFilter]);

  const monthStart = useMemo(() => `${monthYear}-${String(month).padStart(2, '0')}-01`, [monthYear, month]);
  const monthEnd = useMemo(() => lastDayOfMonth(monthYear, month), [monthYear, month]);

  useFocusEffect(
    useCallback(() => {
      let alive = true;
      const snap = `${viewTab}:${categoryFilter}:${period}:${periodAnchor}:${monthYear}-${month}:${selectedDate}`;
      (async () => {
        const db = await getDb();
        const rangeMeta = await resolveBilanRange(db, period, periodAnchor);
        const synthNext =
          LIFESTYLE_PRODUCT && daVariant === 'nocturne' && viewTab === 'overview'
            ? await loadBilanHautesTerresSynth(db, period, periodAnchor)
            : null;
        const kpisNext =
          viewTab === 'category' && categoryFilter === 'porn'
            ? await getPornCategoryKpis(db, period, periodAnchor)
            : viewTab === 'category' && habitCategoryId
              ? await getCategoryKpis(db, habitCategoryId, period, periodAnchor)
              : [];
        const overviewNext = LIFESTYLE_PRODUCT
          ? []
          : await getBilanOverview(db, period, periodAnchor);
        const lifestyleNext = LIFESTYLE_PRODUCT
          ? await getBilanLifestyleOverview(db, period, periodAnchor)
          : null;
        const recordsNext = await getBilanRecords(db, categoryFilter, period, periodAnchor);
        const overviewKpisNext =
          viewTab === 'overview' ? await getBilanPeriodOverviewKpis(db, period, periodAnchor) : [];
        const personnelNext =
          viewTab === 'overview' ? await getBilanPersonnelPeriodKpi(db, period, periodAnchor) : null;
        const metric =
          evolutionMetric ?? (categoryFilter != null ? defaultEvolutionMetric(categoryFilter) : 'real_actions');
        const evolutionNext =
          viewTab === 'overview' || viewTab === 'category'
            ? await getEvolutionSeries(db, metric, period, periodAnchor)
            : [];
        let alcoholDistNext: Array<{ label: string; value: number; color: string }> = [];
        if (viewTab === 'category' && categoryFilter === 'alcool') {
          const from = rangeMeta.from;
          const to = rangeMeta.to;
          const raw = await getAlcoholStateDistributionPercents(db, from, to);
          const colorFor = (label: string) => {
            if (label.includes('Consommation')) return palette.danger;
            if (label.includes('Zéro')) return palette.success;
            return palette.line;
          };
          alcoholDistNext = raw.map((slice) => ({ ...slice, color: colorFor(slice.label) }));
        }
        let monthDaysNext: BilanMonthDay[] = [];
        let dayActionsNext: BilanDayAction[] = [];
        let journalCounts: Record<string, number> = {};
        let daySummary: JournalDaySummary | null = null;
        if (viewTab === 'calendar') {
          monthDaysNext =
            categoryFilter === 'porn'
              ? await getPornMonthDayVisuals(db, monthYear, month)
              : await getMonthDayVisuals(db, monthYear, month, habitCategoryId);
          dayActionsNext =
            categoryFilter === 'porn'
              ? await getPornDayActions(db, selectedDate)
              : await getDayActions(db, selectedDate, habitCategoryId);
          if (LIFESTYLE_PRODUCT) {
            journalCounts = await aggregateJournalActivityCounts(
              db,
              monthStart,
              monthEnd,
              DEFAULT_JOURNAL_DAY_FILTERS,
            );
            daySummary = await aggregateJournalDaySummary(db, selectedDate, DEFAULT_JOURNAL_DAY_FILTERS);
          }
        }
        if (!alive || snap !== `${viewTab}:${categoryFilter}:${period}:${periodAnchor}:${monthYear}-${month}:${selectedDate}`) {
          return;
        }
        setPeriodLabel(LIFESTYLE_PRODUCT && lifestyleNext ? lifestyleNext.periodLabel : rangeMeta.label);
        setKpis(kpisNext);
        setDayActions(dayActionsNext);
        setOverview(overviewNext);
        setLifestyleOverview(lifestyleNext?.lines ?? []);
        setRecords(recordsNext);
        setPeriodOverviewKpis(overviewKpisNext);
        setPersonnelKpi(personnelNext);
        setEvolution(evolutionNext);
        setAlcoholDistSlices(alcoholDistNext);
        setMonthDays(monthDaysNext);
        setJournalActivityByDate(journalCounts);
        setJournalDaySummary(daySummary);
        setHautesTerresSynth(synthNext);
        setResolvedPeriodDays(rangeMeta.dates.length);
      })();
      return () => {
        alive = false;
      };
    }, [
      viewTab,
      habitCategoryId,
      categoryFilter,
      monthYear,
      month,
      monthStart,
      monthEnd,
      selectedDate,
      period,
      periodAnchor,
      evolutionMetric,
      palette.danger,
      palette.line,
      palette.success,
      daVariant,
    ]),
  );

  const categoryHint = useMemo(() => {
    if (categoryFilter === 'porn') return BILAN_EXTRA_CATEGORIES.porn.emptyHint;
    if (habitCategoryId) return HABIT_CATEGORY_BY_ID[habitCategoryId].emptyHint;
    return null;
  }, [categoryFilter, habitCategoryId]);

  const evolutionPoints = evolution.map((b) => ({ label: b.label, value: b.value }));
  const evolutionUnit = useMemo(() => evolutionSeriesUnit(evolution, activeEvolutionMetric), [evolution, activeEvolutionMetric]);
  const evolutionUnitHint = evolutionUnit ? ` · ${bilanChartUnitLabel(evolutionUnit)}` : '';
  const mpCharts = LIFESTYLE_PRODUCT;

  const shiftDisplayedMonth = (delta: number) => {
    const next = shiftMonth(monthYear, month, delta);
    setMonthYear(next.year);
    setMonth(next.month);
    setPeriod('month');
  };

  const overviewLines = LIFESTYLE_PRODUCT ? lifestyleOverview : overview;

  return (
    <MasterpieceDaProvider variant={daVariant}>
    <TabScrollView
      style={nocturneBg}
      header={<TabWalletTitleBar title="Bilan" showBrandWordmark={daVariant === 'nocturne'} />}
    >
      {!LIFESTYLE_PRODUCT ? (
        <Body muted>Consultation uniquement — détails RPG : onglet Héros.</Body>
      ) : null}

      <BilanViewTabs
        value={viewTab}
        onChange={(tab) => {
          setViewTab(tab);
          if (tab === 'overview') {
            setCategoryFilter(null);
            setEvolutionMetric(null);
          }
          if (tab === 'calendar') {
            setCategoryFilter(null);
            setEvolutionMetric(null);
            setPeriod('month');
          }
        }}
      />
      {viewTab !== 'calendar' ? (
        <>
          {LIFESTYLE_PRODUCT && daVariant === 'nocturne' ? (
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs, marginBottom: spacing.xs }}>
              {(
                [
                  { id: '7d' as const, label: '7 j' },
                  { id: '30d' as const, label: '30 j' },
                  { id: '90d' as const, label: '90 j' },
                  { id: '365d' as const, label: '1 an' },
                ] as const
              ).map((c) => (
                <MasterpieceFilterChip
                  key={c.id}
                  label={c.label}
                  selected={period === c.id}
                  onPress={() => setPeriod(c.id)}
                  testID={`bilan-period-${c.id}`}
                />
              ))}
            </View>
          ) : (
            <PeriodSelector value={period} onChange={setPeriod} showCalendarMonth={false} />
          )}
          {periodLabel && !(LIFESTYLE_PRODUCT && daVariant === 'nocturne') ? (
            <PeriodCoverageBanner label={periodLabel} />
          ) : null}
        </>
      ) : null}

      {viewTab === 'category' ? (
        <View style={s.catIconRow}>
          {LIFESTYLE_PRODUCT ? (
            <MasterpieceFilterChip
              label="Toutes"
              selected={categoryFilter == null}
              onPress={() => {
                setCategoryFilter(null);
                setEvolutionMetric(null);
              }}
              testID="bilan-category-all"
            />
          ) : null}
          {HABIT_CATEGORIES.map((c) => (
            <MasterpieceFilterChip
              key={c.id}
              label={c.label}
              selected={categoryFilter === c.id}
              onPress={() => {
                setCategoryFilter(c.id);
                setEvolutionMetric(null);
              }}
              testID={`bilan-category-${c.id}`}
            />
          ))}
        </View>
      ) : null}

      {!LIFESTYLE_PRODUCT && viewTab === 'category' ? (
        <View style={[s.chipRow, { marginTop: spacing.xs }]}>
          <Chip
            label="Toutes"
            selected={categoryFilter == null}
            onPress={() => {
              setCategoryFilter(null);
              setEvolutionMetric(null);
            }}
          />
          {HABIT_CATEGORIES.map((c) => (
            <Chip
              key={c.id}
              label={c.label}
              leading={<HabitCategoryIcon categoryId={c.id} size={16} color={c.color} />}
              selected={categoryFilter === c.id}
              onPress={() => {
                setCategoryFilter(c.id);
                setEvolutionMetric(null);
              }}
            />
          ))}
        </View>
      ) : null}

      {viewTab === 'category' && evolutionMetricChoices.length > 1 ? (
        <>
          <Text style={s.section}>Métrique d&apos;évolution</Text>
          <View style={s.chipRow}>
            {evolutionMetricChoices.map((id) =>
              LIFESTYLE_PRODUCT ? (
                <MasterpieceFilterChip
                  key={id}
                  label={BILAN_EVOLUTION_METRIC_LABELS[id]}
                  selected={activeEvolutionMetric === id}
                  onPress={() => setEvolutionMetric(id)}
                  testID={`bilan-evolution-metric-${id}`}
                />
              ) : (
                <Chip
                  key={id}
                  label={BILAN_EVOLUTION_METRIC_LABELS[id]}
                  selected={activeEvolutionMetric === id}
                  onPress={() => setEvolutionMetric(id)}
                />
              ),
            )}
          </View>
        </>
      ) : null}
      {viewTab === 'category' && categoryHint ? (
        <View style={{ marginBottom: spacing.xs }}>
          <Body muted>{categoryHint}</Body>
        </View>
      ) : null}

      {viewTab === 'overview' ? (
        <>
          {daVariant === 'nocturne' && hautesTerresSynth ? (
            <MasterpieceBilanHautesTerresSynth
              synth={hautesTerresSynth}
              periodDaysLabel={`${resolvedPeriodDays} j`}
            />
          ) : null}
          {LIFESTYLE_PRODUCT ? (
            <>
              <Text style={s.section}>Succès</Text>
              <SecondaryLink
                label="Collection de succès et récupération des étoiles"
                onPress={() => router.push('/achievements/lifestyle')}
              />
              <SecondaryLink
                label="Historique du registre d’étoiles"
                onPress={() => router.push('/points/history')}
              />
            </>
          ) : null}
          {daVariant === 'nocturne' ? null : (
            <StatCard title={"Vue d'ensemble"} accentColor={accent}>
              {overviewLines.map((k) => {
                const compareNote =
                  'compareNote' in k && typeof k.compareNote === 'string' ? k.compareNote : null;
                return (
                  <View key={k.label} style={s.kpiRow}>
                    <View style={{ flex: 1 }}>
                      <Body muted>{k.label}</Body>
                      {compareNote ? <Body muted>{compareNote}</Body> : null}
                    </View>
                    <Text style={s.kpiVal}>{k.value}</Text>
                  </View>
                );
              })}
            </StatCard>
          )}
          {LIFESTYLE_PRODUCT ? (
            <View style={s.card}>
              <Text style={s.cardTitle}>7 catégories — indicateurs période</Text>
              <View style={s.kpiGrid}>
                {periodOverviewKpis.map((line) => (
                  <MasterpieceMetricTile
                    key={line.categoryId}
                    testID={`bilan-kpi-${line.categoryId}`}
                    label={line.label}
                    value={line.value}
                    hint={line.metricLabel}
                    secondaryHint={
                      line.secondaryMetricLabel
                        ? `${line.secondaryMetricLabel} : ${line.secondaryValue ?? '—'}`
                        : undefined
                    }
                    borderColor={line.color}
                    leading={<HabitCategoryIcon categoryId={line.categoryId} size={16} color={line.color} />}
                    onPress={() => {
                      setCategoryFilter(line.categoryId);
                      setEvolutionMetric(null);
                      setViewTab('category');
                    }}
                  />
                ))}
              </View>
            </View>
          ) : null}
          {personnelKpi ? (
            <View style={s.card}>
              <Text style={s.cardTitle}>Personnel (données existantes)</Text>
              <View style={s.kpiRow}>
                <Body muted>{personnelKpi.label}</Body>
                <Text style={s.kpiVal}>{personnelKpi.value}</Text>
              </View>
              <Body muted>Routines et objectifs : pas de refonte M6-R ; taux limité aux occurrences enregistrées.</Body>
            </View>
          ) : null}
          <Text style={s.section}>Tendances & séries</Text>
          <ChartCard
            title={`Évolution${evolutionUnitHint}`}
            points={evolutionPoints}
            accent={accent}
            mode="line"
            masterpiece={mpCharts}
          />
          <View style={s.card}>
            <Text style={s.cardTitle}>Records</Text>
            <BilanRecordGrid records={records} />
          </View>
        </>
      ) : null}

      {viewTab === 'calendar' ? (
        <>
          <Text style={s.section}>Calendrier</Text>
          {LIFESTYLE_PRODUCT ? (
            <>
              <CalendarNavigation
                title={monthTitleFr(monthYear, month)}
                onPrevious={() => shiftDisplayedMonth(-1)}
                onNext={() => shiftDisplayedMonth(1)}
                onToday={() => {
                  const ym = parseYearMonth(today);
                  setMonthYear(ym.year);
                  setMonth(ym.month);
                  setSelectedDate(today);
                  setPeriod('month');
                }}
                testID="bilan-calendar-nav"
              />
              <MasterpieceMonthCalendar
                year={monthYear}
                month={month}
                today={today}
                selectedDate={selectedDate}
                activityByDate={journalActivityByDate}
                onSelectDate={(d) => {
                  setSelectedDate(d);
                  setPeriod('month');
                }}
                testID="bilan-masterpiece-month"
              />
            </>
          ) : (
            <>
              <CalendarLegend />
              <MonthlyCalendar
                year={monthYear}
                month={month}
                today={today}
                selectedDate={selectedDate}
                days={monthDays}
                accentColor={accent}
                onSelectDate={setSelectedDate}
                onMonthChange={(y, m) => {
                  setMonthYear(y);
                  setMonth(m);
                }}
              />
            </>
          )}
          {LIFESTYLE_PRODUCT && journalDaySummary ? (
            <DaySummary localDate={selectedDate} summary={journalDaySummary} />
          ) : null}
          <SecondaryLink
            label="Ouvrir le journal de ce jour"
            onPress={() => router.push({ pathname: '/journal', params: { focusDate: selectedDate } })}
          />
          {!LIFESTYLE_PRODUCT ? (
            <>
              <Text style={s.section}>Jour — {selectedDate}</Text>
              {dayActions.length === 0 ? (
                <Body muted>Aucune action ce jour.</Body>
              ) : (
                dayActions.map((a, i) => (
                  <View key={`${a.title}-${i}`} style={s.actionRow}>
                    <Text style={s.actionSym}>{a.symbol}</Text>
                    <View style={{ flex: 1 }}>
                      <Text style={s.actionTitle}>{a.title}</Text>
                      <Body muted>{a.detail}</Body>
                    </View>
                  </View>
                ))
              )}
            </>
          ) : null}
        </>
      ) : null}

      {viewTab === 'category' ? (
        <>
          {categoryFilter != null && kpis.length > 0 ? (
            <StatCard
              title={
                categoryFilter === 'porn'
                  ? BILAN_EXTRA_CATEGORIES.porn.label
                  : HABIT_CATEGORY_BY_ID[categoryFilter as HabitCategoryId].label
              }
              accentColor={accent}
            >
              <KpiLines lines={kpis} />
            </StatCard>
          ) : categoryFilter == null ? (
            <Body muted>Choisis une catégorie (icônes ci-dessus) pour les graphiques et records.</Body>
          ) : kpis.length === 0 ? (
            <Body muted>Aucune donnée sur cette période pour cette catégorie.</Body>
          ) : null}
          {categoryFilter === 'alcool' ? (
            <DistributionCard
              title="Répartition des jours (période)"
              slices={alcoholDistSlices}
              emptyHint="Aucun jour éligible sur cette période."
              masterpiece={mpCharts}
            />
          ) : null}
          {categoryFilter != null ? (
            <ChartCard
              title={`Histogramme${evolutionUnitHint}`}
              points={evolutionPoints}
              accent={accent}
              mode="bar"
              masterpiece={mpCharts}
              emptyHint="Aucun événement enregistré — ou valeur nulle sur la période."
            />
          ) : null}
          {records.length > 0 ? (
            <View style={s.card}>
              <Text style={s.cardTitle}>Records vs période</Text>
              <BilanRecordGrid
                records={records}
                categoryLabel={
                  categoryFilter === 'porn'
                    ? BILAN_EXTRA_CATEGORIES.porn.label
                    : categoryFilter
                      ? HABIT_CATEGORY_BY_ID[categoryFilter as HabitCategoryId].label
                      : null
                }
              />
            </View>
          ) : null}
        </>
      ) : null}

      {goals.length === 0 ? null : (
        <View style={{ marginTop: spacing.lg }}>
          <Body muted>
            {goals.filter((g) => g.status === 'active').length} objectif(s) actif(s) — synthèse par catégorie ci-dessus.
          </Body>
        </View>
      )}
    </TabScrollView>
    </MasterpieceDaProvider>
  );
}