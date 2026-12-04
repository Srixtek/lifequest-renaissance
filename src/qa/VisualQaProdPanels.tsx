import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { ForestScene } from '../design-system/ForestScene';
import { CampChronoSummaries } from '../design-system/CampChronoSummaries';
import { Body, Chip } from '../design-system/ui';
import { CollapsibleSection } from '../design-system/CollapsibleSection';
import { NextChallengeCard } from '../design-system/NextChallengeCard';
import { spacing, typography, useThemedStyles } from '../design-system/theme';
import {
  DAILY_HABIT_NAV_CATEGORIES,
  PERSONNEL_HABIT_CATEGORY,
  activeCountLabel,
} from '../data/content/habitCategories';
import { HabitCategoryIcon } from '../design-system/HabitCategoryIcon';
import { DailyQuestsBlock } from '../design-system/DailyQuestsBlock';
import { CategoryHeader } from '../design-system/CategoryHeader';
import { VapeTracker } from '../design-system/VapeTracker';
import { PornTracker } from '../design-system/PornTracker';
import { AlcoholTracker } from '../design-system/AlcoholTracker';
import { SportTracker } from '../design-system/SportTracker';
import { ProchesTracker } from '../design-system/ProchesTracker';
import { DiversTracker } from '../design-system/DiversTracker';
import { ScreenFreeTracker } from '../design-system/ScreenFreeTracker';
import { BilanRecordGrid } from '../design-system/BilanRecordGrid';
import { BilanBarChart, BilanLineChart } from '../design-system/BilanCharts';
import { TabWalletTitleBar } from '../design-system/ux/TabWalletTitleBar';
import { ForgeEquipmentPanel } from '../design-system/ForgeEquipmentPanel';
import { MonthlyCalendar } from '../design-system/MonthlyCalendar';
import { getDb } from '../data/db/client';
import {
  getBilanOverview,
  getBilanRecords,
  getBilanPeriodOverviewKpis,
  getEvolutionSeries,
  type BilanPeriodCategoryKpi,
  type BilanRecordLine,
} from '../domain/services/bilanAdvancedService';
import { getCategoryKpis, getMonthDayVisuals, type BilanKpiLine, type BilanMonthDay } from '../domain/services/bilanAnalyticsService';
import type { ChartPoint } from '../design-system/BilanCharts';
import { useAppStore } from '../state/appStore';
import { VISUAL_QA_SCREEN_ORDER, type VisualQaScreenId } from './visualFixtures';
import { VISUAL_DAILY_HARNESS_SCREENS } from './VisualQaDailyPanels';
import {
  FIXTURE_ALCOOL_KPIS,
  FIXTURE_SPORT_KPIS,
  FIXTURE_BILAN_RECORDS_ALCOOL,
  FIXTURE_BILAN_RECORDS_SPORT,
  FIXTURE_EVOLUTION_ALCOOL,
  FIXTURE_EVOLUTION_SPORT,
  VISUAL_DAILY_TODAY,
} from './visualDailyFixtures';

const NOOP = () => undefined;
const NOOP_ASYNC = async () => undefined;

const IA_FIXTURE_TEST_ID: Partial<Record<VisualQaScreenId, string>> = {
  home: 'visual-qa-fixture-A',
  habits: 'visual-qa-fixture-F',
  missions: 'visual-qa-fixture-G',
  chronos: 'visual-qa-fixture-H',
  bilan: 'visual-qa-fixture-J3',
  'bilan-sport': 'visual-qa-fixture-IA12',
  'bilan-alcool': 'visual-qa-fixture-IA13',
  'daily-vape': 'visual-qa-fixture-IA04',
  'daily-alcool': 'visual-qa-fixture-IA05',
  'daily-sport': 'visual-qa-fixture-IA06',
  'daily-proches': 'visual-qa-fixture-IA07',
  'daily-sans-ecran': 'visual-qa-fixture-IA08',
  'daily-porn': 'visual-qa-fixture-IA09',
  'daily-divers': 'visual-qa-fixture-IA10',
};

function fixtureTestId(screen: VisualQaScreenId): string {
  return IA_FIXTURE_TEST_ID[screen] ?? `visual-qa-fixture-${screen}`;
}

function legacyFixtureTestId(screen: VisualQaScreenId): string {
  const fx = VISUAL_QA_SCREEN_ORDER.find((s) => s.id === screen)?.fixture ?? 'X';
  return `visual-qa-fixture-${fx}`;
}

type Props = {
  screen: VisualQaScreenId;
};

function CategoryBilanDetail({
  screen,
  title,
  categoryId,
  accent,
  fallbackKpis,
  fallbackRecords,
  fallbackEvolution,
  unitHint,
}: {
  screen: VisualQaScreenId;
  title: string;
  categoryId: 'sport' | 'alcool';
  accent: string;
  fallbackKpis: BilanKpiLine[];
  fallbackRecords: BilanRecordLine[];
  fallbackEvolution: ChartPoint[];
  unitHint: string;
}) {
  const profile = useAppStore((s) => s.profile);
  const [kpis, setKpis] = useState<BilanKpiLine[]>(fallbackKpis);
  const [records, setRecords] = useState<BilanRecordLine[]>(fallbackRecords);
  const [evolution, setEvolution] = useState(fallbackEvolution);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const db = await getDb();
        const opts = {
          timeZone: profile?.timezone ?? 'Europe/Paris',
          dayStartHour: profile?.dayStartHour ?? 4,
          now: new Date('2026-12-02T12:00:00.000Z'),
        };
        const k = await getCategoryKpis(db, categoryId, '30d', VISUAL_DAILY_TODAY, opts);
        const rec = await getBilanRecords(db, categoryId, '30d', VISUAL_DAILY_TODAY, opts);
        const metric = categoryId === 'sport' ? 'sport_minutes' : 'alcool_grams';
        const evo = await getEvolutionSeries(db, metric, '30d', VISUAL_DAILY_TODAY, opts);
        if (!alive) return;
        if (k.length > 0) setKpis(k);
        if (rec.length > 0) setRecords(rec);
        const pts: ChartPoint[] = evo.map((b) => ({ label: b.label, value: b.value }));
        if (pts.some((p: ChartPoint) => p.value != null)) setEvolution(pts);
      } catch {
        /* fixtures affichées */
      }
    })();
    return () => {
      alive = false;
    };
  }, [categoryId, profile?.dayStartHour, profile?.timezone]);

  return (
    <View testID={fixtureTestId(screen)}>
      <TabWalletTitleBar title={`Bilan — ${title}`} />
      <View style={{ marginTop: spacing.sm }}>
        {kpis.map((k) => (
          <View key={k.label} style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 4 }}>
            <Body muted>{k.label}</Body>
            <Text style={{ fontWeight: '700' }}>{k.value}</Text>
          </View>
        ))}
      </View>
      <Text style={[typography.subtitle, { marginTop: spacing.md }]}>Évolution{unitHint}</Text>
      <BilanLineChart points={evolution} accent={accent} />
      <BilanRecordGrid records={records} categoryLabel={title} />
    </View>
  );
}

export function VisualQaProdPanels({ screen }: Props) {
  const styles = useThemedStyles((colors) => ({
    grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', marginTop: spacing.xs },
    tile: {
      width: '48%',
      minHeight: 88,
      marginBottom: spacing.sm,
      padding: spacing.md,
      borderRadius: 14,
      borderWidth: 1.5,
      backgroundColor: colors.card,
      justifyContent: 'center',
    },
    tileName: { ...typography.caption, fontWeight: '700', marginTop: 6 },
    kpiGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginTop: spacing.sm },
    kpiTile: {
      width: '48%',
      minHeight: 72,
      padding: spacing.sm,
      borderRadius: 10,
      borderWidth: 1,
    },
  }));

  const profile = useAppStore((s) => s.profile);
  const goals = useAppStore((s) => s.goals);
  const [overviewKpis, setOverviewKpis] = useState<BilanPeriodCategoryKpi[]>([]);
  const [bilanRecords, setBilanRecords] = useState<BilanRecordLine[]>([]);
  const [monthDays, setMonthDays] = useState<BilanMonthDay[]>([]);

  const goalsByCategory = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const c of DAILY_HABIT_NAV_CATEGORIES) counts[c.id] = 0;
    counts.personnel = 0;
    for (const g of goals) {
      if (g.status !== 'active') continue;
      const cid = g.categoryId ?? 'divers';
      counts[cid] = (counts[cid] ?? 0) + 1;
    }
    return counts;
  }, [goals]);

  const loadBilan = useCallback(async () => {
    try {
      const db = await getDb();
      const opts = {
        timeZone: profile?.timezone ?? 'Europe/Paris',
        dayStartHour: profile?.dayStartHour ?? 4,
        now: new Date('2026-12-02T12:00:00.000Z'),
      };
      const kpis = await getBilanPeriodOverviewKpis(db, '30d', VISUAL_DAILY_TODAY, opts);
      const overview = await getBilanOverview(db, '30d', VISUAL_DAILY_TODAY, opts);
      const recs = await getBilanRecords(db, 'sport', '30d', VISUAL_DAILY_TODAY, opts);
      const days = await getMonthDayVisuals(db, 2026, 12, 'sport', opts);
      if (kpis.length > 0) setOverviewKpis(kpis);
      if (recs.length > 0) setBilanRecords(recs);
      if (days.length > 0) setMonthDays(days);
      void overview;
    } catch {
      /* rendu avec listes vides */
    }
  }, [profile?.dayStartHour, profile?.timezone]);

  useEffect(() => {
    if (screen === 'bilan') void loadBilan();
  }, [loadBilan, screen]);

  if (VISUAL_DAILY_HARNESS_SCREENS.includes(screen)) {
    switch (screen) {
      case 'home':
        return (
          <View testID={fixtureTestId('home')} accessibilityLabel="Fixture A">
            <TabWalletTitleBar title="Accueil" />
            <ForestScene />
            <Text style={typography.caption}>Eloria · Vie réelle — quêtes et habitudes du jour</Text>
            <NextChallengeCard
              title="20 min de marche"
              subtitle="Mission en cours"
              targetLine="12 / 20 min"
              ctaLabel="Continuer"
              onPress={NOOP}
            />
            <Text style={[typography.subtitle, { marginTop: spacing.sm }]}>Chronos actifs</Text>
            <CampChronoSummaries />
            <Text style={[typography.subtitle, { marginTop: spacing.sm }]}>7 habitudes</Text>
            <View style={styles.grid}>
              {DAILY_HABIT_NAV_CATEGORIES.map((c) => (
                <View key={c.id} style={[styles.tile, { borderColor: c.color }]}>
                  <HabitCategoryIcon categoryId={c.id} size={28} color={c.color} />
                  <Text style={[styles.tileName, { color: c.color }]}>{c.label}</Text>
                </View>
              ))}
            </View>
            <CollapsibleSection title="Missions du jour" hint="Réclamables et disponibles" defaultOpen>
              <DailyQuestsBlock onOpenActivity={NOOP} />
            </CollapsibleSection>
          </View>
        );
      case 'habits':
        return (
          <View testID={fixtureTestId('habits')}>
            <TabWalletTitleBar title="Quêtes" />
            <View style={styles.grid}>
              {DAILY_HABIT_NAV_CATEGORIES.map((c) => (
                <Pressable key={c.id} style={[styles.tile, { borderColor: c.color }]}>
                  <HabitCategoryIcon categoryId={c.id} size={28} color={c.color} />
                  <Text style={[styles.tileName, { color: c.color }]}>{c.label}</Text>
                  <Text style={typography.caption}>{activeCountLabel(goalsByCategory[c.id] ?? 0)}</Text>
                </Pressable>
              ))}
              <Pressable style={[styles.tile, { borderColor: PERSONNEL_HABIT_CATEGORY.color }]}>
                <HabitCategoryIcon categoryId="personnel" size={28} color={PERSONNEL_HABIT_CATEGORY.color} />
                <Text style={[styles.tileName, { color: PERSONNEL_HABIT_CATEGORY.color }]}>
                  {PERSONNEL_HABIT_CATEGORY.label}
                </Text>
                <Text style={typography.caption}>{activeCountLabel(goalsByCategory.personnel ?? 0)}</Text>
              </Pressable>
            </View>
          </View>
        );
      case 'missions':
        return (
          <View testID={fixtureTestId('missions')}>
            <TabWalletTitleBar title="Quêtes" />
            <Chip label="Missions" selected onPress={NOOP} />
            <DailyQuestsBlock onOpenActivity={NOOP} />
          </View>
        );
      case 'daily-vape':
        return (
          <View testID={fixtureTestId('daily-vape')}>
            <CategoryHeader title="Vape" categoryId="vape" onBack={NOOP} onSettings={NOOP} />
            <VapeTracker abstinenceMode />
          </View>
        );
      case 'daily-alcool':
        return (
          <View testID={fixtureTestId('daily-alcool')}>
            <CategoryHeader title="Alcool" categoryId="alcool" onBack={NOOP} onSettings={NOOP} />
            <AlcoholTracker />
          </View>
        );
      case 'daily-sport':
        return (
          <View testID={fixtureTestId('daily-sport')}>
            <CategoryHeader title="Sport" categoryId="sport" onBack={NOOP} onSettings={NOOP} />
            <SportTracker intent={null} />
          </View>
        );
      case 'daily-proches':
        return (
          <View testID={fixtureTestId('daily-proches')}>
            <CategoryHeader title="Proches" categoryId="proches" onBack={NOOP} onSettings={NOOP} />
            <ProchesTracker intent={null} />
          </View>
        );
      case 'daily-sans-ecran':
        return (
          <View testID={fixtureTestId('daily-sans-ecran')}>
            <CategoryHeader title="Sans écran" categoryId="sans_ecran" onBack={NOOP} onSettings={NOOP} />
            <ScreenFreeTracker />
          </View>
        );
      case 'daily-porn':
        return (
          <View testID={fixtureTestId('daily-porn')}>
            <CategoryHeader title="Pornographie" categoryId="porn" onBack={NOOP} onSettings={NOOP} />
            <PornTracker abstinenceMode />
          </View>
        );
      case 'daily-divers':
        return (
          <View testID={fixtureTestId('daily-divers')}>
            <CategoryHeader title="Divers" categoryId="divers" onBack={NOOP} onSettings={NOOP} />
            <DiversTracker intent={null} />
          </View>
        );
      case 'bilan':
        return (
          <View testID={fixtureTestId('bilan')}>
            <TabWalletTitleBar title="Bilan" />
            <Text style={typography.title}>7 catégories — indicateurs période</Text>
            <View style={styles.kpiGrid}>
              {overviewKpis.map((line) => (
                <View key={line.categoryId} style={[styles.kpiTile, { borderColor: line.color }]}>
                  <HabitCategoryIcon categoryId={line.categoryId} size={16} color={line.color} />
                  <Text style={typography.caption}>{line.label}</Text>
                  <Text style={{ fontWeight: '700' }}>{line.value}</Text>
                  <Text style={typography.caption}>{line.metricLabel}</Text>
                  {line.secondaryMetricLabel ? (
                    <Text style={typography.caption}>
                      {line.secondaryMetricLabel} : {line.secondaryValue ?? '—'}
                    </Text>
                  ) : null}
                </View>
              ))}
            </View>
            <BilanLineChart points={FIXTURE_EVOLUTION_SPORT} accent="#4DAF6A" />
            <View testID="visual-qa-marker-bilan-grid">
              <BilanRecordGrid records={bilanRecords.length ? bilanRecords : FIXTURE_BILAN_RECORDS_SPORT} categoryLabel="Sport" />
            </View>
            <MonthlyCalendar
              year={2026}
              month={12}
              today={VISUAL_DAILY_TODAY}
              selectedDate={VISUAL_DAILY_TODAY}
              days={monthDays}
              onSelectDate={NOOP}
              onMonthChange={NOOP}
            />
          </View>
        );
      case 'bilan-sport':
        return (
          <CategoryBilanDetail
            screen="bilan-sport"
            title="Sport"
            categoryId="sport"
            accent="#4DAF6A"
            fallbackKpis={FIXTURE_SPORT_KPIS}
            fallbackRecords={FIXTURE_BILAN_RECORDS_SPORT}
            fallbackEvolution={FIXTURE_EVOLUTION_SPORT}
            unitHint=" (min)"
          />
        );
      case 'bilan-alcool':
        return (
          <CategoryBilanDetail
            screen="bilan-alcool"
            title="Alcool"
            categoryId="alcool"
            accent="#4F86C6"
            fallbackKpis={FIXTURE_ALCOOL_KPIS}
            fallbackRecords={FIXTURE_BILAN_RECORDS_ALCOOL}
            fallbackEvolution={FIXTURE_EVOLUTION_ALCOOL}
            unitHint=" (g pur)"
          />
        );
      default:
        return null;
    }
  }

  switch (screen) {
    case 'home':
      return (
        <View testID={legacyFixtureTestId('home')} accessibilityLabel="Fixture A">
          <ForestScene />
          <Text style={{ ...typography.title, marginTop: spacing.sm }}>{profile?.pseudo ?? 'Campement'}</Text>
          <Body muted>Composants production — CampChronoSummaries + forêt.</Body>
          <CampChronoSummaries />
        </View>
      );
    case 'habits':
      return (
        <View testID={legacyFixtureTestId('habits')} accessibilityLabel="Fixture F">
          <Text style={typography.title}>Habitudes</Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginTop: spacing.sm }}>
            {DAILY_HABIT_NAV_CATEGORIES.map((c) => (
              <View key={c.id} style={{ alignItems: 'center', gap: 4 }}>
                <HabitCategoryIcon categoryId={c.id} size={40} />
                <Chip label={c.label} selected={c.id === 'vape'} onPress={NOOP} />
              </View>
            ))}
          </View>
        </View>
      );
    case 'missions':
      return (
        <View testID={legacyFixtureTestId('missions')} accessibilityLabel="Fixture G">
          <DailyQuestsBlock onOpenActivity={NOOP} />
        </View>
      );
    case 'chronos':
      return (
        <View testID={legacyFixtureTestId('chronos')} accessibilityLabel="Fixture H">
          <Text style={typography.title}>Chronos actifs</Text>
          <CampChronoSummaries />
        </View>
      );
    case 'bilan':
      return (
        <View testID={legacyFixtureTestId('bilan')} accessibilityLabel="Fixture J3">
          <Text style={typography.title}>Bilan — production</Text>
          <View testID="visual-qa-marker-bilan-grid">
            <BilanRecordGrid records={bilanRecords} categoryLabel="Sport" />
          </View>
        </View>
      );
    case 'forge':
      return (
        <View style={{ minHeight: 900 }} testID="visual-qa-fixture-D">
          <ForgeEquipmentPanel busy={false} onMessage={NOOP} onRefresh={NOOP_ASYNC} />
        </View>
      );
    default:
      return null;
  }
}