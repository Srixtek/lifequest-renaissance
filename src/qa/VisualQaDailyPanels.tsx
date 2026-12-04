import React from 'react';
import { Pressable, Text, View } from 'react-native';
import { ForestScene } from '../design-system/ForestScene';
import { CampChronoSummaries } from '../design-system/CampChronoSummaries';
import { NextChallengeCard } from '../design-system/NextChallengeCard';
import { QuestCard } from '../design-system/QuestCard';
import { Body, Button, Chip } from '../design-system/ui';
import { CollapsibleSection } from '../design-system/CollapsibleSection';
import { HABIT_CATEGORIES } from '../data/content/habitCategories';
import { HabitCategoryIcon } from '../design-system/HabitCategoryIcon';
import { CategoryHeader } from '../design-system/CategoryHeader';
import { FantasyPanel } from '../design-system/FantasyPanel';
import { AbstinenceChronoPanel } from '../design-system/AbstinenceChronoPanel';
import { MonthlyCalendar } from '../design-system/MonthlyCalendar';
import { BilanRecordGrid } from '../design-system/BilanRecordGrid';
import { BilanBarChart, BilanLineChart } from '../design-system/BilanCharts';
import { ProgressBar } from '../design-system/ProgressBar';
import { TabWalletTitleBar } from '../design-system/ux/TabWalletTitleBar';
import { spacing, typography, useThemedStyles } from '../design-system/theme';
import type { VisualQaScreenId } from './visualFixtures';
import {
  FIXTURE_ALCOOL_KPIS,
  FIXTURE_BILAN_OVERVIEW_KPIS,
  FIXTURE_BILAN_RECORDS_ALCOOL,
  FIXTURE_BILAN_RECORDS_SPORT,
  FIXTURE_EVOLUTION_ALCOOL,
  FIXTURE_EVOLUTION_SPORT,
  FIXTURE_MISSION_CARDS,
  FIXTURE_SPORT_KPIS,
  FIXTURE_TRACKER_DAY_LINES,
  VISUAL_DAILY_TODAY,
  fixtureAbstinenceChrono,
  fixtureMonthDays,
} from './visualDailyFixtures';

const NOOP = () => undefined;

function fixtureTestId(screen: VisualQaScreenId): string {
  const map: Partial<Record<VisualQaScreenId, string>> = {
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
  return map[screen] ?? `visual-qa-fixture-${screen}`;
}

function MissionFixtureBlock() {
  const styles = useThemedStyles((colors) => ({
    section: { ...typography.label, color: colors.muted, marginTop: spacing.sm, marginBottom: 4 },
    card: {
      marginTop: spacing.xs,
      padding: spacing.sm,
      borderRadius: 10,
      borderWidth: 1,
      borderColor: colors.line,
      backgroundColor: colors.cardHighlight,
    },
    title: { ...typography.subtitle, color: colors.ink },
    badge: { ...typography.caption, color: colors.gold, marginTop: 4 },
    instruction: { ...typography.caption, color: colors.ink, marginTop: 4 },
  }));

  const byState = {
    ready: FIXTURE_MISSION_CARDS.filter((c) => c.state === 'ready'),
    active: FIXTURE_MISSION_CARDS.filter((c) => c.state === 'active'),
    offered: FIXTURE_MISSION_CARDS.filter((c) => c.state === 'offered'),
  };

  return (
    <View>
      <Text style={typography.title}>Missions du jour</Text>
      <Body muted>1/3 acceptées · encore 18 or aujourd&apos;hui</Body>
      {byState.ready.length > 0 ? (
        <>
          <Text style={styles.section}>À réclamer</Text>
          {byState.ready.map((c) => (
            <View key={c.title} style={styles.card}>
              <Text style={styles.title}>{c.title}</Text>
              <Text style={styles.badge}>Prête</Text>
              <Text style={styles.instruction}>{c.instruction}</Text>
              <Text style={styles.badge}>{c.reward}</Text>
              <Button label="Réclamer" onPress={NOOP} compact />
            </View>
          ))}
        </>
      ) : null}
      {byState.active.length > 0 ? (
        <>
          <Text style={styles.section}>En cours</Text>
          {byState.active.map((c) => (
            <View key={c.title} style={styles.card}>
              <Text style={styles.title}>{c.title}</Text>
              <Text style={styles.badge}>En cours</Text>
              <Text style={styles.instruction}>{c.progress}</Text>
            </View>
          ))}
        </>
      ) : null}
      {byState.offered.length > 0 ? (
        <>
          <Text style={styles.section}>Disponibles</Text>
          {byState.offered.map((c) => (
            <View key={c.title} style={styles.card}>
              <Text style={styles.title}>{c.title}</Text>
              <Text style={styles.badge}>Disponible</Text>
              <Text style={styles.instruction}>{c.instruction}</Text>
              <Button label="Accepter" onPress={NOOP} compact />
            </View>
          ))}
        </>
      ) : null}
    </View>
  );
}

function TrackerDayLines({ lines }: { lines: { primary: string; secondary: string }[] }) {
  const styles = useThemedStyles((colors) => ({
    title: { ...typography.label, color: colors.gold, marginTop: spacing.sm, marginBottom: spacing.xs },
    primary: { ...typography.body, color: colors.ink },
    secondary: { ...typography.caption, color: colors.muted, marginTop: 2 },
    line: { marginTop: spacing.xs },
  }));
  return (
    <View>
      <Text style={styles.title}>Jour sélectionné — {VISUAL_DAILY_TODAY}</Text>
      {lines.map((l) => (
        <View key={l.primary} style={styles.line}>
          <Text style={styles.primary}>{l.primary}</Text>
          <Text style={styles.secondary}>{l.secondary}</Text>
        </View>
      ))}
    </View>
  );
}

function TrackerCalendar() {
  return (
    <MonthlyCalendar
      year={2026}
      month={12}
      today={VISUAL_DAILY_TODAY}
      selectedDate={VISUAL_DAILY_TODAY}
      days={fixtureMonthDays()}
      onSelectDate={NOOP}
      onMonthChange={NOOP}
    />
  );
}

function CategoryBilanPanel({
  title,
  accent,
  kpis,
  records,
  evolution,
  unitHint,
}: {
  title: string;
  accent: string;
  kpis: { label: string; value: string }[];
  records: typeof FIXTURE_BILAN_RECORDS_SPORT;
  evolution: typeof FIXTURE_EVOLUTION_SPORT;
  unitHint: string;
}) {
  const styles = useThemedStyles((colors) => ({
    card: {
      marginTop: spacing.sm,
      padding: spacing.md,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: colors.line,
      backgroundColor: colors.bgElevated,
    },
    cardTitle: { ...typography.subtitle, color: colors.ink, marginBottom: spacing.xs },
    kpiRow: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 4 },
  }));
  return (
    <View testID={fixtureTestId('bilan-sport')}>
      <TabWalletTitleBar title="Bilan" />
      <Text style={[typography.title, { marginTop: spacing.sm }]}>{title}</Text>
      <View style={[styles.card, { borderColor: accent }]}>
        <Text style={styles.cardTitle}>Indicateurs période</Text>
        {kpis.map((k) => (
          <View key={k.label} style={styles.kpiRow}>
            <Body muted>{k.label}</Body>
            <Text style={{ fontWeight: '700' }}>{k.value}</Text>
          </View>
        ))}
      </View>
      <View style={styles.card}>
        <Text style={styles.cardTitle}>Évolution{unitHint}</Text>
        <BilanBarChart points={evolution} accent={accent} />
      </View>
      <View style={styles.card}>
        <Text style={styles.cardTitle}>Records</Text>
        <BilanRecordGrid records={records} categoryLabel={title} />
      </View>
      <TrackerCalendar />
    </View>
  );
}

type Props = { screen: VisualQaScreenId };

export function VisualQaDailyPanels({ screen }: Props) {
  const gridStyles = useThemedStyles((colors) => ({
    grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', marginTop: spacing.sm },
    tile: {
      width: '48%',
      minHeight: 88,
      marginBottom: spacing.sm,
      padding: spacing.md,
      borderRadius: 14,
      borderWidth: 1.5,
      backgroundColor: colors.card,
      alignItems: 'center',
      justifyContent: 'center',
    },
    tileName: { ...typography.caption, fontWeight: '700', marginTop: 6 },
    chronoCard: {
      flex: 1,
      minWidth: '46%',
      borderRadius: 12,
      borderWidth: 1,
      padding: spacing.sm,
      marginBottom: spacing.sm,
    },
    kpiGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginTop: spacing.sm },
    kpiTile: {
      width: '48%',
      minHeight: 72,
      padding: spacing.sm,
      borderRadius: 10,
      borderWidth: 1,
    },
  }));

  switch (screen) {
    case 'home':
      return (
        <View testID={fixtureTestId('home')} accessibilityLabel="Fixture A — accueil quotidien">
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
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
            <View style={gridStyles.chronoCard}>
              <Text style={typography.caption}>Vape</Text>
              <Text style={{ fontWeight: '700', color: '#d4af37' }}>06:24:15</Text>
            </View>
            <View style={gridStyles.chronoCard}>
              <Text style={typography.caption}>Alcool</Text>
              <Text style={{ fontWeight: '700', color: '#d4af37' }}>1 j 02:10</Text>
            </View>
          </View>
          <Text style={[typography.subtitle, { marginTop: spacing.sm }]}>7 habitudes</Text>
          <View style={gridStyles.grid}>
            {HABIT_CATEGORIES.map((c) => (
              <View key={c.id} style={[gridStyles.tile, { borderColor: c.color }]}>
                <HabitCategoryIcon categoryId={c.id} size={28} color={c.color} />
                <Text style={[gridStyles.tileName, { color: c.color }]}>{c.label}</Text>
              </View>
            ))}
          </View>
          <CollapsibleSection title="Missions du jour" hint="Réclamables et disponibles" defaultOpen>
            <MissionFixtureBlock />
          </CollapsibleSection>
          <QuestCard title="Sport" category="D" status="unknown" targetLabel="Mouvement" valueLabel="Non renseigné" compact />
        </View>
      );
    case 'habits':
      return (
        <View testID={fixtureTestId('habits')}>
          <TabWalletTitleBar title="Quêtes" />
          <View style={gridStyles.grid}>
            {HABIT_CATEGORIES.map((c) => (
              <Pressable key={c.id} style={[gridStyles.tile, { borderColor: c.color }]}>
                <HabitCategoryIcon categoryId={c.id} size={28} color={c.color} />
                <Text style={[gridStyles.tileName, { color: c.color }]}>{c.label}</Text>
                <Text style={typography.caption}>1 actif</Text>
              </Pressable>
            ))}
          </View>
        </View>
      );
    case 'missions':
      return (
        <View testID={fixtureTestId('missions')}>
          <TabWalletTitleBar title="Quêtes" />
          <Chip label="Missions" selected onPress={NOOP} />
          <MissionFixtureBlock />
        </View>
      );
    case 'chronos':
      return (
        <View testID={fixtureTestId('chronos')}>
          <Text style={typography.title}>Chronos — production</Text>
          <CampChronoSummaries />
        </View>
      );
    case 'bilan':
      return (
        <View testID={fixtureTestId('bilan')}>
          <TabWalletTitleBar title="Bilan" />
          <Text style={typography.title}>7 catégories — indicateurs période</Text>
          <View style={gridStyles.kpiGrid}>
            {FIXTURE_BILAN_OVERVIEW_KPIS.map((line) => (
              <View key={line.categoryId} style={[gridStyles.kpiTile, { borderColor: line.color }]}>
                <HabitCategoryIcon categoryId={line.categoryId === 'personnel' ? 'personnel' : line.categoryId} size={16} color={line.color} />
                <Text style={typography.caption}>{line.label}</Text>
                <Text style={{ fontWeight: '700' }}>{line.value}</Text>
                <Text style={typography.caption}>{line.metricLabel}</Text>
              </View>
            ))}
          </View>
          <View style={{ marginTop: spacing.md }}>
            <Text style={typography.subtitle}>Évolution globale</Text>
            <BilanLineChart points={FIXTURE_EVOLUTION_SPORT} accent="#4DAF6A" />
          </View>
          <View testID="visual-qa-marker-bilan-grid">
            <BilanRecordGrid records={FIXTURE_BILAN_RECORDS_SPORT} categoryLabel="Sport" />
          </View>
        </View>
      );
    case 'bilan-sport':
      return (
        <CategoryBilanPanel
          title="Sport"
          accent="#4DAF6A"
          kpis={FIXTURE_SPORT_KPIS}
          records={FIXTURE_BILAN_RECORDS_SPORT}
          evolution={FIXTURE_EVOLUTION_SPORT}
          unitHint=" (min)"
        />
      );
    case 'bilan-alcool':
      return (
        <View testID={fixtureTestId('bilan-alcool')}>
          <CategoryBilanPanel
            title="Alcool"
            accent="#4F86C6"
            kpis={FIXTURE_ALCOOL_KPIS}
            records={FIXTURE_BILAN_RECORDS_ALCOOL}
            evolution={FIXTURE_EVOLUTION_ALCOOL}
            unitHint=" (g pur)"
          />
        </View>
      );
    case 'daily-vape':
      return (
        <View testID={fixtureTestId('daily-vape')}>
          <CategoryHeader title="Vape" categoryId="vape" onBack={NOOP} onSettings={NOOP} />
          <FantasyPanel>
            <AbstinenceChronoPanel {...fixtureAbstinenceChrono('vape')} />
            <TrackerCalendar />
            <TrackerDayLines lines={FIXTURE_TRACKER_DAY_LINES.vape} />
          </FantasyPanel>
        </View>
      );
    case 'daily-alcool':
      return (
        <View testID={fixtureTestId('daily-alcool')}>
          <CategoryHeader title="Alcool" categoryId="alcool" onBack={NOOP} onSettings={NOOP} />
          <FantasyPanel>
            <AbstinenceChronoPanel {...fixtureAbstinenceChrono('alcohol')} />
            <Body muted>Journal du jour — 0,4 g ≠ zéro explicite</Body>
            <TrackerCalendar />
            <TrackerDayLines lines={FIXTURE_TRACKER_DAY_LINES.alcool} />
          </FantasyPanel>
        </View>
      );
    case 'daily-sport':
      return (
        <View testID={fixtureTestId('daily-sport')}>
          <CategoryHeader title="Sport" categoryId="sport" onBack={NOOP} onSettings={NOOP} />
          <FantasyPanel>
            <Text style={typography.subtitle}>Marche libre</Text>
            <Button label="Démarrer une marche" onPress={NOOP} />
            <Body muted>Distance facultative — pas de double comptage journal</Body>
            <ProgressBar progress={0.55} />
            <TrackerCalendar />
            <TrackerDayLines lines={FIXTURE_TRACKER_DAY_LINES.sport} />
          </FantasyPanel>
        </View>
      );
    case 'daily-proches':
      return (
        <View testID={fixtureTestId('daily-proches')}>
          <CategoryHeader title="Proches" categoryId="proches" onBack={NOOP} onSettings={NOOP} />
          <FantasyPanel>
            <Button label="Appel rapide" onPress={NOOP} />
            <Body muted>Contacts · suivi hebdo · or crédité une fois</Body>
            <TrackerCalendar />
          </FantasyPanel>
        </View>
      );
    case 'daily-sans-ecran':
      return (
        <View testID={fixtureTestId('daily-sans-ecran')}>
          <CategoryHeader title="Sans écran" categoryId="sans_ecran" onBack={NOOP} onSettings={NOOP} />
          <FantasyPanel>
            <Text style={typography.subtitle}>Chrono libre — 01:24:08</Text>
            <Body muted>Défis optionnels · paliers 15 min → 8 h</Body>
            <ProgressBar progress={0.35} />
            <TrackerCalendar />
          </FantasyPanel>
        </View>
      );
    case 'daily-porn':
      return (
        <View testID={fixtureTestId('daily-porn')}>
          <CategoryHeader title="Personnel" categoryId="personnel" onBack={NOOP} onSettings={NOOP} />
          <FantasyPanel>
            <AbstinenceChronoPanel {...fixtureAbstinenceChrono('porn')} />
            <TrackerCalendar />
          </FantasyPanel>
        </View>
      );
    case 'daily-divers':
      return (
        <View testID={fixtureTestId('daily-divers')}>
          <CategoryHeader title="Divers" categoryId="divers" onBack={NOOP} onSettings={NOOP} />
          <FantasyPanel>
            <Text style={typography.subtitle}>Lecture — 2 / 3 aujourd&apos;hui</Text>
            <Button label="Valider" onPress={NOOP} />
            <Button label="Passer" variant="secondary" onPress={NOOP} />
            <TrackerCalendar />
          </FantasyPanel>
        </View>
      );
    default:
      return <Body muted>Écran quotidien non mappé : {screen}</Body>;
  }
}

/** Écrans V1-10I-A capturables sans SQLite prod. */
export const VISUAL_DAILY_HARNESS_SCREENS: VisualQaScreenId[] = [
  'home',
  'habits',
  'missions',
  'daily-vape',
  'daily-alcool',
  'daily-sport',
  'daily-proches',
  'daily-sans-ecran',
  'daily-porn',
  'daily-divers',
  'bilan',
  'bilan-sport',
  'bilan-alcool',
];