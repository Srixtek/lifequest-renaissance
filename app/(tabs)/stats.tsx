import { useCallback, useMemo, useState } from 'react';
import { View, Text, StyleSheet, Pressable } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { Body, Chip, TabScrollView } from '@/src/design-system/ui';
import { HabitCategoryIcon } from '@/src/design-system/HabitCategoryIcon';
import { MonthlyCalendar } from '@/src/design-system/MonthlyCalendar';
import { BilanRecordGrid } from '@/src/design-system/BilanRecordGrid';
import { BilanBarChart, BilanLineChart, BilanPieChart, BilanViewTabs } from '@/src/design-system/BilanCharts';
import { TabWalletTitleBar } from '@/src/design-system/ux/TabWalletTitleBar';
import { spacing, useColors, useThemedStyles } from '@/src/design-system/theme';
import { useAppStore } from '@/src/state/appStore';
import { getDb } from '@/src/data/db/client';
import { HABIT_CATEGORIES, HABIT_CATEGORY_BY_ID } from '@/src/data/content/habitCategories';
import type { HabitCategoryId } from '@/src/domain/models/types';
import {
  bilanPeriodAnchor,
  getCategoryKpis,
  getDayActions,
  getMonthDayVisuals,
  getPornDayActions,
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
  getCategoryDistribution,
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
  type BilanDistributionSlice,
  type BilanOverviewLine,
  type BilanRecordLine,
} from '@/src/domain/services/bilanAdvancedService';
import { parseYearMonth } from '@/src/domain/rules/bilanCalendar';
import { bilanChartUnitLabel } from '@/src/domain/services/bilanAnalyticsService';
import type { ChartBucket } from '@/src/domain/services/bilanAnalyticsService';

type BilanViewTab = 'overview' | 'calendar' | 'category';

export default function StatsScreen() {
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

  const palette = useColors();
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
  const [distribution, setDistribution] = useState<BilanDistributionSlice[]>([]);
  const [evolution, setEvolution] = useState<ChartBucket[]>([]);
  const [periodOverviewKpis, setPeriodOverviewKpis] = useState<BilanPeriodCategoryKpi[]>([]);
  const [personnelKpi, setPersonnelKpi] = useState<BilanPersonnelPeriodKpi | null>(null);
  const [evolutionMetric, setEvolutionMetric] = useState<BilanEvolutionMetricId | null>(null);

  const habitCategoryId: HabitCategoryId | null =
    categoryFilter != null && categoryFilter !== 'porn' ? categoryFilter : null;

  const accent = useMemo(() => {
    if (categoryFilter === 'porn') return BILAN_EXTRA_CATEGORIES.porn.color;
    if (habitCategoryId) return HABIT_CATEGORY_BY_ID[habitCategoryId].color;
    return palette.ember;
  }, [categoryFilter, habitCategoryId, palette.ember]);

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
        const distributionNext = await getCategoryDistribution(db, period, periodAnchor);
        const overviewKpisNext = await getBilanPeriodOverviewKpis(db, period, periodAnchor);
        const personnelNext = await getBilanPersonnelPeriodKpi(db, period, periodAnchor);
        const metric =
          evolutionMetric ?? (categoryFilter != null ? defaultEvolutionMetric(categoryFilter) : 'real_actions');
        const evolutionNext = await getEvolutionSeries(db, metric, period, periodAnchor);
        if (!alive || snap !== `${categoryFilter}:${period}:${periodAnchor}:${monthYear}-${month}:${selectedDate}`) return;
        setMonthDays(monthDaysNext);
        setKpis(kpisNext);
        setDayActions(dayActionsNext);
        setOverview(overviewNext);
        setRecords(recordsNext);
        setDistribution(distributionNext);
        setPeriodOverviewKpis(overviewKpisNext);
        setPersonnelKpi(personnelNext);
        setEvolution(evolutionNext);
      })();
      return () => {
        alive = false;
      };
    }, [habitCategoryId, categoryFilter, monthYear, month, selectedDate, period, periodAnchor, evolutionMetric]),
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
      <Body muted>Consultation uniquement — détails RPG : onglet Héros.</Body>

      <BilanViewTabs value={viewTab} onChange={setViewTab} />

      <Text style={styles.section}>Période</Text>
      <View style={styles.chipRow}>
        <Chip label="7 j" selected={period === '7d'} onPress={() => setPeriod('7d')} />
        <Chip label="30 j" selected={period === '30d'} onPress={() => setPeriod('30d')} />
        <Chip label="1 an" selected={period === '365d'} onPress={() => setPeriod('365d')} />
        <Chip label="Mois civil" selected={period === 'month'} onPress={() => setPeriod('month')} />
      </View>

      <Text style={styles.section}>Catégorie</Text>
      <View style={styles.chipRow}>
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
        <Chip
          label={BILAN_EXTRA_CATEGORIES.porn.label}
          leading={<HabitCategoryIcon categoryId="porn" size={16} color={BILAN_EXTRA_CATEGORIES.porn.color} />}
          selected={categoryFilter === 'porn'}
          onPress={() => {
            setCategoryFilter('porn');
            setEvolutionMetric(null);
          }}
        />
      </View>
      {evolutionMetricChoices.length > 1 ? (
        <>
          <Text style={styles.section}>Métrique d&apos;évolution</Text>
          <View style={styles.chipRow}>
            {evolutionMetricChoices.map((id) => (
              <Chip
                key={id}
                label={BILAN_EVOLUTION_METRIC_LABELS[id]}
                selected={activeEvolutionMetric === id}
                onPress={() => setEvolutionMetric(id)}
              />
            ))}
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
          <View style={[styles.card, { borderColor: accent }]}>
            <Text style={styles.cardTitle}>Vue d&apos;ensemble</Text>
            {overview.map((k) => (
              <View key={k.label} style={styles.kpiRow}>
                <Body muted>{k.label}</Body>
                <Text style={styles.kpiVal}>{k.value}</Text>
              </View>
            ))}
          </View>
          <View style={styles.card}>
            <Text style={styles.cardTitle}>7 catégories — indicateurs période</Text>
            <View style={styles.kpiGrid}>
              {periodOverviewKpis.map((line) => (
                <Pressable
                  key={line.categoryId}
                  accessibilityRole="button"
                  accessibilityLabel={`${line.label}, ${line.value}, ${line.metricLabel}`}
                  style={({ pressed }) => [
                    styles.kpiTile,
                    { borderColor: line.color },
                    pressed ? styles.kpiTilePressed : null,
                  ]}
                  onPress={() => {
                    setCategoryFilter(line.categoryId);
                    setEvolutionMetric(null);
                    setViewTab('category');
                  }}
                >
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                    <HabitCategoryIcon categoryId={line.categoryId} size={16} color={line.color} />
                    <Text style={styles.kpiTileLabel} numberOfLines={1}>
                      {line.label}
                    </Text>
                  </View>
                  <Text style={styles.kpiTileMetric}>{line.value}</Text>
                  <Text style={styles.kpiTileHint}>{line.metricLabel}</Text>
                </Pressable>
              ))}
            </View>
          </View>
          {personnelKpi ? (
            <View style={styles.card}>
              <Text style={styles.cardTitle}>Personnel</Text>
              <View style={styles.kpiRow}>
                <Body muted>{personnelKpi.label}</Body>
                <Text style={styles.kpiVal}>{personnelKpi.value}</Text>
              </View>
            </View>
          ) : null}
          {distribution.length > 0 ? (
            <View style={styles.card}>
              <Text style={styles.cardTitle}>Répartition (période)</Text>
              <BilanPieChart slices={distribution} />
            </View>
          ) : null}
          {evolutionPoints.some((p) => p.value != null) ? (
            <View style={styles.card}>
              <Text style={styles.cardTitle}>Évolution{evolutionUnitHint}</Text>
              <BilanLineChart points={evolutionPoints} accent={accent} />
            </View>
          ) : null}
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Records</Text>
            <BilanRecordGrid records={records} />
          </View>
        </>
      ) : null}

      {viewTab === 'calendar' ? (
        <>
          <Text style={styles.section}>Calendrier</Text>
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
          <Text style={styles.section}>Jour — {selectedDate}</Text>
          {dayActions.length === 0 ? (
            <Body muted>Aucune action ce jour.</Body>
          ) : (
            dayActions.map((a, i) => (
              <View key={`${a.title}-${i}`} style={styles.actionRow}>
                <Text style={styles.actionSym}>{a.symbol}</Text>
                <View style={{ flex: 1 }}>
                  <Text style={styles.actionTitle}>{a.title}</Text>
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
            <View style={[styles.card, { borderColor: accent }]}>
              <Text style={styles.cardTitle}>
                {categoryFilter === 'porn'
                  ? BILAN_EXTRA_CATEGORIES.porn.label
                  : HABIT_CATEGORY_BY_ID[categoryFilter as HabitCategoryId].label}
              </Text>
              {kpis.map((k) => (
                <View key={k.label} style={styles.kpiRow}>
                  <Body muted>{k.label}</Body>
                  <Text style={styles.kpiVal}>{k.value}</Text>
                </View>
              ))}
            </View>
          ) : categoryFilter == null ? (
            <Body muted>Choisis une catégorie pour voir les indicateurs détaillés.</Body>
          ) : null}
          {evolutionPoints.some((p) => p.value != null) ? (
            <View style={styles.card}>
              <Text style={styles.cardTitle}>Histogramme{evolutionUnitHint}</Text>
              <BilanBarChart points={evolutionPoints} accent={accent} />
            </View>
          ) : null}
          {records.length > 0 ? (
            <View style={styles.card}>
              <Text style={styles.cardTitle}>Records vs période</Text>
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
