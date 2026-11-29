import { useCallback, useMemo, useState } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { useFocusEffect } from 'expo-router';
import Svg, { Rect, Text as SvgText } from 'react-native-svg';
import { Body, Chip, TabScrollView } from '@/src/design-system/ui';
import { MonthlyCalendar } from '@/src/design-system/MonthlyCalendar';
import { colors, spacing } from '@/src/design-system/theme';
import { useAppStore } from '@/src/state/appStore';
import { getDb } from '@/src/data/db/client';
import { coverageLabel, goalChart, type GoalStats } from '@/src/domain/services/statsService';
import { publicGoalTitle } from '@/src/domain/content/goalDisplay';
import { HABIT_CATEGORIES, HABIT_CATEGORY_BY_ID, categoryForGoal } from '@/src/data/content/habitCategories';
import type { HabitCategoryId } from '@/src/domain/models/types';
import {
  bilanPeriodAnchor,
  bucketedMeasureSeries,
  getCategoryKpis,
  getDayActions,
  getMonthDayVisuals,
  type BilanDayAction,
  type BilanKpiLine,
  type BilanMonthDay,
  type BilanPeriod,
} from '@/src/domain/services/bilanAnalyticsService';
import { parseYearMonth } from '@/src/domain/rules/bilanCalendar';

export default function StatsScreen() {
  const goals = useAppStore((s) => s.goals);
  const today = useAppStore((s) => s.today);
  const initialYm = parseYearMonth(today);

  const [categoryId, setCategoryId] = useState<HabitCategoryId | null>(null);
  const [monthYear, setMonthYear] = useState(initialYm.year);
  const [month, setMonth] = useState(initialYm.month);
  const [selectedDate, setSelectedDate] = useState(today);
  const [period, setPeriod] = useState<BilanPeriod>('30d');
  const [window, setWindow] = useState<7 | 30>(7);
  const [stats, setStats] = useState<GoalStats[]>([]);
  const [monthDays, setMonthDays] = useState<BilanMonthDay[]>([]);
  const [kpis, setKpis] = useState<BilanKpiLine[]>([]);
  const [dayActions, setDayActions] = useState<BilanDayAction[]>([]);
  const [measureSeries, setMeasureSeries] = useState<{ label: string; value: number | null }[]>([]);

  const scopedGoals = useMemo(() => {
    const active = goals.filter((g) => g.status === 'active');
    if (!categoryId) return active;
    return active.filter((g) => categoryForGoal(g) === categoryId);
  }, [goals, categoryId]);

  const accent = categoryId ? HABIT_CATEGORY_BY_ID[categoryId].color : colors.ember;

  const periodAnchor = useMemo(
    () => bilanPeriodAnchor(period, monthYear, month, selectedDate),
    [period, monthYear, month, selectedDate],
  );

  useFocusEffect(
    useCallback(() => {
      (async () => {
        const db = await getDb();
        const visuals = await getMonthDayVisuals(db, monthYear, month, categoryId);
        setMonthDays(visuals);
        if (categoryId) {
          setKpis(await getCategoryKpis(db, categoryId, period, periodAnchor));
        } else {
          setKpis([]);
        }
        setDayActions(await getDayActions(db, selectedDate, categoryId));
        const all: GoalStats[] = [];
        for (const g of scopedGoals) {
          all.push(await goalChart(db, g.id, today, window));
        }
        setStats(all);
        const measureGoal = scopedGoals.find((g) => g.followWithoutXp);
        if (measureGoal) {
          const buckets = await bucketedMeasureSeries(db, measureGoal.id, period, periodAnchor);
          setMeasureSeries(buckets.map((b) => ({ label: b.label, value: b.value })));
        } else {
          setMeasureSeries([]);
        }
      })();
    }, [scopedGoals, today, window, categoryId, monthYear, month, selectedDate, period, periodAnchor]),
  );

  return (
    <TabScrollView>
      <Text style={styles.pageTitle}>Bilan</Text>
      <Body muted>Suivi réel de tes habitudes. Niveau et XP : onglet Héros.</Body>

      <Text style={styles.section}>Catégorie</Text>
      <View style={styles.chipRow}>
        <Chip label="Toutes" selected={categoryId == null} onPress={() => setCategoryId(null)} />
        {HABIT_CATEGORIES.map((c) => (
          <Chip
            key={c.id}
            label={c.symbol}
            selected={categoryId === c.id}
            onPress={() => setCategoryId(c.id)}
          />
        ))}
      </View>
      {categoryId ? (
        <View style={{ marginBottom: spacing.xs }}>
          <Body muted>
            {HABIT_CATEGORY_BY_ID[categoryId].label} — {HABIT_CATEGORY_BY_ID[categoryId].emptyHint}
          </Body>
        </View>
      ) : null}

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
        <Body muted>Aucune action enregistrée ce jour (aucune activité inventée).</Body>
      ) : (
        dayActions.map((a, i) => (
          <View key={`${a.categoryId}-${i}`} style={styles.actionRow}>
            <Text style={styles.actionSym}>{a.symbol}</Text>
            <View style={{ flex: 1 }}>
              <Text style={styles.actionTitle}>{a.title}</Text>
              <Body muted>{a.detail}</Body>
            </View>
          </View>
        ))
      )}

      <Text style={styles.section}>Période</Text>
      <View style={styles.chipRow}>
        <Chip label="7 j" selected={period === '7d'} onPress={() => setPeriod('7d')} />
        <Chip label="30 j" selected={period === '30d'} onPress={() => setPeriod('30d')} />
        <Chip label="1 an" selected={period === '365d'} onPress={() => setPeriod('365d')} />
        <Chip label="Mois civil" selected={period === 'month'} onPress={() => setPeriod('month')} />
      </View>

      {categoryId && kpis.length > 0 ? (
        <View style={[styles.card, { borderColor: accent }]}>
          <Text style={styles.goalTitle}>{HABIT_CATEGORY_BY_ID[categoryId].label}</Text>
          {kpis.map((k) => (
            <View key={k.label} style={styles.kpiRow}>
              <Body muted>{k.label}</Body>
              <Text style={styles.kpiVal}>{k.value}</Text>
            </View>
          ))}
        </View>
      ) : null}

      {measureSeries.length > 0 ? (
        <View style={styles.card}>
          <Text style={styles.goalTitle}>Mesures (agrégées)</Text>
          <Svg width="100%" height={64} viewBox={`0 0 ${measureSeries.length * 14} 64`}>
            {measureSeries.map((p, i) => {
              const max = Math.max(...measureSeries.map((x) => x.value ?? 0), 1);
              const h = p.value != null ? Math.max(4, (p.value / max) * 40) : 4;
              return (
                <Rect
                  key={p.label + i}
                  x={i * 14}
                  y={48 - h}
                  width={10}
                  height={h}
                  fill={accent}
                  rx={2}
                />
              );
            })}
            <SvgText x={0} y={62} fill={colors.muted} fontSize="7">
              {measureSeries[0]?.label} → {measureSeries[measureSeries.length - 1]?.label}
            </SvgText>
          </Svg>
        </View>
      ) : null}

      <Text style={styles.section}>Tes habitudes</Text>
      <View style={styles.chipRow}>
        <Chip label="7 jours" selected={window === 7} onPress={() => setWindow(7)} />
        <Chip label="30 jours" selected={window === 30} onPress={() => setWindow(30)} />
      </View>

      {stats.map((s) => {
        const goal = goals.find((g) => g.id === s.goalId);
        const displayTitle = goal ? publicGoalTitle(goal) : s.title;
        const catColor = goal ? HABIT_CATEGORY_BY_ID[categoryForGoal(goal)].color : colors.line;
        return (
          <View key={s.goalId} style={[styles.card, { borderLeftWidth: 3, borderLeftColor: catColor }]}>
            <Text style={styles.goalTitle}>{displayTitle}</Text>
            <Body muted>{coverageLabel(s)}</Body>
            {s.followWithoutXp ? (
              <Body muted>
                Mode Mesurer — jours renseignés : {s.covered}/{s.window}
              </Body>
            ) : (
              <Body muted>
                Succès déclarés : {s.successCount}/{s.window}
              </Body>
            )}
            <Svg width="100%" height={56} viewBox={`0 0 ${s.points.length * 12} 56`}>
              {s.points.map((p, i) => {
                const color = s.followWithoutXp
                  ? p.status === 'unknown'
                    ? colors.line
                    : colors.muted
                  : p.status === 'success'
                    ? colors.success
                    : p.status === 'partial'
                      ? colors.warn
                      : p.status === 'miss'
                        ? colors.danger
                        : colors.line;
                return <Rect key={p.date} x={i * 12} y={8} width={10} height={40} fill={color} rx={2} />;
              })}
              <SvgText x={0} y={54} fill={colors.muted} fontSize="8">
                {s.points[0]?.date} → {s.points[s.points.length - 1]?.date}
              </SvgText>
            </Svg>
          </View>
        );
      })}
    </TabScrollView>
  );
}

const styles = StyleSheet.create({
  pageTitle: { color: colors.ink, fontWeight: '700', fontSize: 22, marginBottom: spacing.xs },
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
  goalTitle: { color: colors.ink, fontWeight: '700', marginBottom: 4 },
  kpiRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 4 },
  kpiVal: { color: colors.ink, fontWeight: '700' },
  actionRow: { flexDirection: 'row', gap: spacing.sm, marginBottom: spacing.sm, alignItems: 'flex-start' },
  actionSym: { fontSize: 18 },
  actionTitle: { color: colors.ink, fontWeight: '600' },
});