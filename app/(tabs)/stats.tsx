import { useCallback, useMemo, useState } from 'react';
import { View, Text, StyleSheet, Pressable } from 'react-native';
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
  PeriodSelector,
  StatCard,
} from '@/src/design-system/bilan/BilanStatsUi';
import { TabWalletTitleBar } from '@/src/design-system/ux/TabWalletTitleBar';
import { spacing, useColors, useThemedStyles } from '@/src/design-system/theme';
import { useAppStore } from '@/src/state/appStore';
import { LIFESTYLE_PRODUCT } from '@/src/config/lifestyleProduct';
import { SecondaryLink } from '@/src/design-system/ui';
import { MasterpieceFilterChip } from '@/src/design-system/masterpiece/MasterpieceFilterChip';
import { MasterpieceMetricTile } from '@/src/design-system/masterpiece/MasterpieceMetricTile';
import {
  useMasterpieceSemanticTokens,
  useMasterpieceThemedStyles,
} from '@/src/design-system/masterpiece/semanticTokens';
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
} from '@/src/domain/services/bilanAdvancedService';
import { parseYearMonth } from '@/src/domain/rules/bilanCalendar';
import { bilanChartUnitLabel } from '@/src/domain/services/bilanAnalyticsService';
import type { ChartBucket } from '@/src/domain/services/bilanAnalyticsService';

type BilanViewTab = 'overview' | 'calendar' | 'category';

export default function StatsScreen() {
  const router = useRouter();
  const styles = useThemedStyles((colors) => ({
  kpiGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginTop: spacing.xs },
  kpiTile: {
    width: '48%',
    minHeight: 72,
    padding: spacing.sm,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.bg,
  },
  kpiTilePressed: { opacity: 0.88 },
  kpiTileLabel: { color: colors.muted, fontSize: 11, fontWeight: '600' },
  kpiTileMetric: { color: colors.ink, fontWeight: '700', marginTop: 4, fontSize: 15 },
  kpiTileHint: { color: colors.muted, fontSize: 10, marginTop: 2 },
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
}));

  const mpStyles = useMasterpieceThemedStyles((colors, semantic) => ({
    kpiGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginTop: spacing.xs },
    kpiTile: {
      width: '48%',
      minHeight: 72,
      padding: spacing.sm,
      borderRadius: 10,
      borderWidth: 1,
      borderColor: semantic.border.subtle,
      backgroundColor: semantic.surface.canvas,
    },
    kpiTilePressed: { opacity: 0.88 },
    kpiTileLabel: { color: semantic.text.secondary, fontSize: 11, fontWeight: '600' },
    kpiTileMetric: { color: semantic.text.primary, fontWeight: '700', marginTop: 4, fontSize: 15 },
    kpiTileHint: { color: semantic.text.secondary, fontSize: 10, marginTop: 2 },
    section: { color: semantic.accent.interactive, fontWeight: '700', marginTop: spacing.lg, marginBottom: spacing.sm },
    chipRow: { flexDirection: 'row', flexWrap: 'wrap', marginBottom: spacing.sm },
    card: {
      marginTop: spacing.sm,
      padding: spacing.md,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: semantic.border.subtle,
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
  }));

  const s = LIFESTYLE_PRODUCT ? mpStyles : styles;

  const palette = useColors();
  const semantic = useMasterpieceSemanticTokens();
  const goals = useAppStore((s) => s.goals);
  const today = useAppStore((s) => s.today);
  const initialYm = parseYearMonth(today);

  const [viewTab, setViewTab] = useState<BilanViewTab>('overview');
  const [categoryFilter, setCategoryFilter] = useState<BilanCategoryFilter>(null);
  const [monthYear, setMonthYear] = useState(initialYm.year);
  const [month, setMonth] = useState(initialYm.month);
  const [selectedDate, setSelectedDate] = useState(today);
  const [period, setPeriod] = useState<BilanPeriod>('30d');
  const [monthDays, setMonthDays] = useState<BilanMonthDay[]>([]);
  const [kpis, setKpis] = useState<BilanKpiLine[]>([]);
  const [dayActions, setDayActions] = useState<BilanDayAction[]>([]);
  const [overview, setOverview] = useState<BilanOverviewLine[]>([]);
  const [records, setRecords] = useState<BilanRecordLine[]>([]);
  const [evolution, setEvolution] = useState<ChartBucket[]>([]);
  const [periodOverviewKpis, setPeriodOverviewKpis] = useState<BilanPeriodCategoryKpi[]>([]);
  const [personnelKpi, setPersonnelKpi] = useState<BilanPersonnelPeriodKpi | null>(null);
  const [evolutionMetric, setEvolutionMetric] = useState<BilanEvolutionMetricId | null>(null);
  const [alcoholDistSlices, setAlcoholDistSlices] = useState<Array<{ label: string; value: number; color: string }>>([]);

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

  useFocusEffect(
    useCallback(() => {
      let alive = true;
      const snap = `${categoryFilter}:${period}:${periodAnchor}:${monthYear}-${month}:${selectedDate}`;
      (async () => {
        const db = await getDb();
        const monthDaysNext =
          categoryFilter === 'porn'
            ? await getPornMonthDayVisuals(db, monthYear, month)
            : await getMonthDayVisuals(db, monthYear, month, habitCategoryId);
        const kpisNext =
          categoryFilter === 'porn'
            ? await getPornCategoryKpis(db, period, periodAnchor)
            : habitCategoryId
              ? await getCategoryKpis(db, habitCategoryId, period, periodAnchor)
              : [];
        const dayActionsNext =
          categoryFilter === 'porn'
            ? await getPornDayActions(db, selectedDate)
            : await getDayActions(db, selectedDate, habitCategoryId);
        const overviewNext = await getBilanOverview(db, period, periodAnchor);
        const recordsNext = await getBilanRecords(db, categoryFilter, period, periodAnchor);
        const overviewKpisNext = await getBilanPeriodOverviewKpis(db, period, periodAnchor);
        const personnelNext = await getBilanPersonnelPeriodKpi(db, period, periodAnchor);
        const metric =
          evolutionMetric ?? (categoryFilter != null ? defaultEvolutionMetric(categoryFilter) : 'real_actions');
        const evolutionNext = await getEvolutionSeries(db, metric, period, periodAnchor);
        let alcoholDistNext: Array<{ label: string; value: number; color: string }> = [];
        if (categoryFilter === 'alcool') {
          const range = periodRange(period, periodAnchor, today);
          const from = range[0]!;
          const to = range[range.length - 1]!;
          const raw = await getAlcoholStateDistributionPercents(db, from, to);
          const colorFor = (label: string) => {
            if (label.includes('Consommation')) return palette.danger;
            if (label.includes('Zéro')) return palette.success;
            return palette.line;
          };
          alcoholDistNext = raw.map((s) => ({ ...s, color: colorFor(s.label) }));
        }
        if (!alive || snap !== `${categoryFilter}:${period}:${periodAnchor}:${monthYear}-${month}:${selectedDate}`) return;
        setMonthDays(monthDaysNext);
        setKpis(kpisNext);
        setDayActions(dayActionsNext);
        setOverview(overviewNext);
        setRecords(recordsNext);
        setPeriodOverviewKpis(overviewKpisNext);
        setPersonnelKpi(personnelNext);
        setEvolution(evolutionNext);
        setAlcoholDistSlices(alcoholDistNext);
      })();
      return () => {
        alive = false;
      };
    }, [habitCategoryId, categoryFilter, monthYear, month, selectedDate, period, periodAnchor, evolutionMetric, today, palette.danger, palette.line, palette.success]),
  );

  const categoryHint = useMemo(() => {
    if (categoryFilter === 'porn') return BILAN_EXTRA_CATEGORIES.porn.emptyHint;
    if (habitCategoryId) return HABIT_CATEGORY_BY_ID[habitCategoryId].emptyHint;
    return null;
  }, [categoryFilter, habitCategoryId]);

  const evolutionPoints = evolution.map((b) => ({ label: b.label, value: b.value }));
  const evolutionUnit = useMemo(() => evolutionSeriesUnit(evolution, activeEvolutionMetric), [evolution, activeEvolutionMetric]);
  const evolutionUnitHint = evolutionUnit ? ` · ${bilanChartUnitLabel(evolutionUnit)}` : '';

  return (
    <TabScrollView header={<TabWalletTitleBar title="Bilan" />}>
      <Body muted>
        {LIFESTYLE_PRODUCT
          ? 'Statistiques de tes habitudes et trackers — consultation seule.'
          : 'Consultation uniquement — détails RPG : onglet Héros.'}
      </Body>

      <BilanViewTabs value={viewTab} onChange={setViewTab} />
      <PeriodSelector value={period} onChange={setPeriod} />
      <View style={[s.chipRow, { marginTop: spacing.xs }]}>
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
        ) : (
          <Chip
            label="Toutes"
            selected={categoryFilter == null}
            onPress={() => {
              setCategoryFilter(null);
              setEvolutionMetric(null);
            }}
          />
        )}
        {HABIT_CATEGORIES.map((c) =>
          LIFESTYLE_PRODUCT ? (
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
          ) : (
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
          ),
        )}
      </View>

      {LIFESTYLE_PRODUCT ? (
        <>
          <Text style={s.section}>Succès</Text>
          <SecondaryLink label="Voir les succès évolutifs (étoiles)" onPress={() => router.push('/achievements/lifestyle')} />
        </>
      ) : null}

      {evolutionMetricChoices.length > 1 ? (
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
      {categoryHint ? (
        <View style={{ marginBottom: spacing.xs }}>
          <Body muted>{categoryHint}</Body>
        </View>
      ) : null}

      {viewTab === 'overview' ? (
        <>
          <StatCard title={"Vue d'ensemble"} accentColor={accent}>
            {overview.map((k) => (
              <View key={k.label} style={s.kpiRow}>
                <Body muted>{k.label}</Body>
                <Text style={s.kpiVal}>{k.value}</Text>
              </View>
            ))}
          </StatCard>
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
          {personnelKpi ? (
            <View style={s.card}>
              <Text style={s.cardTitle}>Personnel</Text>
              <View style={s.kpiRow}>
                <Body muted>{personnelKpi.label}</Body>
                <Text style={s.kpiVal}>{personnelKpi.value}</Text>
              </View>
            </View>
          ) : null}
          <ChartCard
            title={`Évolution${evolutionUnitHint}`}
            points={evolutionPoints}
            accent={accent}
            mode="line"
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
            <Body muted>Choisis une catégorie pour voir les indicateurs détaillés.</Body>
          ) : null}
          {categoryFilter === 'alcool' ? (
            <DistributionCard
              title="Répartition des jours (période)"
              slices={alcoholDistSlices}
              emptyHint="Aucun jour éligible sur cette période."
            />
          ) : null}
          <ChartCard
            title={`Histogramme${evolutionUnitHint}`}
            points={evolutionPoints}
            accent={accent}
            mode="bar"
          />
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
  );
}
