import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect, useGlobalSearchParams, useLocalSearchParams, useRouter } from 'expo-router';
import { Body, SecondaryLink, TabScrollView } from '@/src/design-system/ui';
import { CollapsibleSection } from '@/src/design-system/CollapsibleSection';
import { spacing, typography, useThemedStyles } from '@/src/design-system/theme';
import {
  buildMasterpieceSemanticTokens,
  useMasterpieceSemanticTokens,
} from '@/src/design-system/masterpiece/semanticTokens';
import { EmptyState, QuestCard } from '@/src/design-system/QuestCard';
import { CATEGORY_SHORT } from '@/src/design-system/categoryLabels';
import { GOAL_TEMPLATES } from '@/src/data/content/goalTemplates';
import { useAppStore } from '@/src/state/appStore';
import type { GoalDefinition, TrackingStatus } from '@/src/domain/models/types';
import { publicGoalTitle } from '@/src/domain/content/goalDisplay';
import { getDb } from '@/src/data/db/client';
import { habitsCategoryHref, objectivesHref, LIFESTYLE_TABS } from '@/src/navigation/lifestyleTabPaths';
import { delayMinutesForTier } from '@/src/domain/content/vapeChallengeDefs';
import { CampChronoSummaries } from '@/src/design-system/CampChronoSummaries';
import { TabWalletTitleBar } from '@/src/design-system/ux/TabWalletTitleBar';
import { HABIT_CATEGORIES } from '@/src/data/content/habitCategories';
import { HabitCategoryIcon } from '@/src/design-system/HabitCategoryIcon';
import { DailyQuestsBlock } from '@/src/design-system/DailyQuestsBlock';
import { getDailyQuestBlock } from '@/src/domain/services/dailyQuestService';
import type { DailyOpenRoute } from '@/src/domain/services/dailyQuestNavigation';
import { LIFESTYLE_PRODUCT } from '@/src/config/lifestyleProduct';
import { masterpieceDaVariantFor } from '@/src/config/masterpieceVisualMode';
import { MasterpieceDaProvider } from '@/src/design-system/masterpiece/da/MasterpieceDaContext';
import { hautesTerresPilotCanvas } from '@/src/design-system/masterpiece/nocturne/nocturneSurfaces';
import { useThemeStore } from '@/src/state/themeStore';
import { HautesTerresHomeHero } from '@/src/design-system/masterpiece/HautesTerresHomeHero';
import { listTodayRoutines } from '@/src/domain/services/lifestyleRoutineService';
import type { HautesTerresRoutineSummary } from '@/src/design-system/masterpiece/HautesTerresHomeHero';
import { localDateWithDayStart } from '@/src/domain/rules/dates';
import { LifestyleQuickActions } from '@/src/design-system/LifestyleQuickActions';
import { LifestyleRoutinesPanel } from '@/src/design-system/LifestyleRoutinesPanel';
import { LifestylePointsTodayCard } from '@/src/design-system/LifestylePointsTodayCard';
import { MasterpieceCard } from '@/src/design-system/masterpiece/MasterpieceCard';
import { MasterpieceHomeHero } from '@/src/design-system/masterpiece/MasterpieceHomeHero';
import { MasterpieceSectionHeader } from '@/src/design-system/masterpiece/MasterpieceSectionHeader';
import type { LucideIcon } from 'lucide-react-native';
import { BarChart3, LayoutGrid, Link2, Repeat, Star, Target, Timer, Zap } from 'lucide-react-native';
import { LifestyleStatsSummaryCard } from '@/src/design-system/LifestyleStatsSummaryCard';
import { JournalWeekGlance } from '@/src/design-system/masterpiece/journal/JournalWeekGlance';
import {
  DEFAULT_HOME_LAYOUT,
  HOME_SECTION_LABELS,
  loadHomeLayout,
  type HomeSectionId,
  type LifestyleHomeLayout,
} from '@/src/domain/services/lifestyleHomeLayoutService';
import {
  ensureRedemptionAccueilMissionsVisible,
  REDEMPTION_FIXTURE_PSEUDO,
  restoreBundledRedemptionFixtureForced,
  restoreBundledRedemptionFixtureForPhaseE,
} from '@/src/qa/bundledRedemptionGateFixture';
import { isAndroidInternalQaBuild } from '@/src/data/db/dbIdentity';

function todayStatusLabel(
  goal: GoalDefinition,
  status: TrackingStatus,
  hasValue: boolean,
): string {
  if (goal.followWithoutXp) {
    if (status === 'unknown' && !hasValue) return 'Non renseigné';
    if (hasValue || status !== 'unknown') return 'Renseigné';
  }
  if (status === 'success') return 'Accompli';
  if (status === 'partial') return 'Partiel';
  if (status === 'miss') return 'Écart';
  if (status === 'paused') return 'En pause';
  return 'Non renseigné';
}

function pickRouteParam(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

async function warmDailyQuestBlockForQa(db: Awaited<ReturnType<typeof getDb>>): Promise<void> {
  try {
    await Promise.race([
      getDailyQuestBlock(db),
      new Promise<void>((resolve) => {
        setTimeout(resolve, 30_000);
      }),
    ]);
  } catch {
    /* smoke : le bloc UI retentera via DailyQuestsBlock */
  }
}

export default function CampScreen() {
  const router = useRouter();
  type QaRouteParams = {
    qaBundledFixture?: string | string[];
    qaEnsureAccueilMissions?: string | string[];
    qaPhaseEFixture?: string | string[];
    qaRestoreNonce?: string | string[];
    campQaPhaseE?: string | string[];
  };
  const localParams = useLocalSearchParams<QaRouteParams>();
  const globalParams = useGlobalSearchParams<QaRouteParams>();
  const qaBundledFixture =
    pickRouteParam(globalParams.qaBundledFixture) ?? pickRouteParam(localParams.qaBundledFixture);
  const qaEnsureAccueilMissions =
    pickRouteParam(globalParams.qaEnsureAccueilMissions) ??
    pickRouteParam(localParams.qaEnsureAccueilMissions);
  const qaPhaseEFixture =
    pickRouteParam(globalParams.qaPhaseEFixture) ?? pickRouteParam(localParams.qaPhaseEFixture);
  const campQaPhaseE =
    pickRouteParam(globalParams.campQaPhaseE) ?? pickRouteParam(localParams.campQaPhaseE);
  const qaRestoreNonce =
    pickRouteParam(globalParams.qaRestoreNonce) ?? pickRouteParam(localParams.qaRestoreNonce);
  const refresh = useAppStore((s) => s.refresh);
  const bundledRestoreHandledNonce = useRef<string | undefined>(undefined);
  const ensureAccueilHandledNonce = useRef<string | undefined>(undefined);
  const semantic = useMasterpieceSemanticTokens();

  const styles = useThemedStyles((colors) => ({
  heroOverlay: {
    marginBottom: spacing.sm,
  },
  realm: { ...typography.label, color: colors.muted },
  pseudo: {
    ...typography.hero,
    color: LIFESTYLE_PRODUCT ? semantic.text.primary : colors.ink,
    marginTop: 4,
  },
  welcomeLine: {
    ...typography.caption,
    color: LIFESTYLE_PRODUCT ? semantic.text.secondary : colors.muted,
    marginTop: 2,
    marginBottom: spacing.xs,
  },
  dateLine: {
    ...typography.caption,
    color: LIFESTYLE_PRODUCT ? semantic.text.secondary : colors.muted,
    marginBottom: spacing.xs,
  },
  sectionTitle: { ...typography.title, color: colors.ink, marginTop: spacing.sm, fontSize: 17, lineHeight: 22 },
  quickRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginBottom: spacing.xs },
  compactBlock: { gap: spacing.xs, marginBottom: spacing.sm },
  habitRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs, marginTop: spacing.xs, marginBottom: spacing.sm },
  habitChip: {
    width: '24%',
    minWidth: 72,
    alignItems: 'center',
    paddingVertical: spacing.xs,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: LIFESTYLE_PRODUCT ? semantic.border.subtle : colors.line,
    backgroundColor: LIFESTYLE_PRODUCT ? semantic.surface.inset : undefined,
  },
  habitChipLabel: {
    ...typography.caption,
    fontSize: 10,
    marginTop: 2,
    textAlign: 'center',
    color: LIFESTYLE_PRODUCT ? semantic.text.primary : colors.ink,
  },
}));

  const profile = useAppStore((s) => s.profile);
  const goals = useAppStore((s) => s.goals);
  const todayTracking = useAppStore((s) => s.todayTracking);
  const todayLabel = useAppStore((s) => s.today);
  const themeId = useThemeStore((s) => s.themeId);
  const [routineHeroSummary, setRoutineHeroSummary] = useState<HautesTerresRoutineSummary | null>(null);
  const [vapeDelayMin, setVapeDelayMin] = useState<number | null>(null);
  const [vapeRunning, setVapeRunning] = useState(false);
  const [homeLayout, setHomeLayout] = useState<LifestyleHomeLayout>(DEFAULT_HOME_LAYOUT);
  const [redemptionQaReady, setRedemptionQaReady] = useState(false);
  const [bundledRestoreActive, setBundledRestoreActive] = useState(false);
  const [chronoSectionVisible, setChronoSectionVisible] = useState(false);
  const [accueilSectionsReady, setAccueilSectionsReady] = useState(!LIFESTYLE_PRODUCT);

  useEffect(() => {
    if (!todayLabel || !LIFESTYLE_PRODUCT) {
      setRoutineHeroSummary(null);
      return;
    }
    let cancelled = false;
    void (async () => {
      const db = await getDb();
      const wd = new Date(`${todayLabel}T12:00:00`).getDay();
      const weekdayIndex = wd === 0 ? 6 : wd - 1;
      const rows = await listTodayRoutines(db, todayLabel, weekdayIndex);
      let done = 0;
      let total = 0;
      for (const row of rows) {
        total += row.steps.length;
        done += row.doneStepIds.size;
      }
      if (cancelled) return;
      setRoutineHeroSummary(total > 0 ? { done, total, label: 'étapes du soir' } : null);
    })();
    return () => {
      cancelled = true;
    };
  }, [todayLabel]);

  const activeGoals = useMemo(
    () => goals.filter((g) => g.status === 'active'),
    [goals],
  );

  const vapeAbstinenceMode = useMemo(
    () => activeGoals.some((g) => g.templateId === 'vape_sessions' && g.kind === 'abstinence'),
    [activeGoals],
  );

  const priorityGoals = useMemo(
    () => activeGoals.filter((g) => g.templateId !== 'vape_sessions'),
    [activeGoals],
  );

  const vapeGoal = useMemo(
    () => activeGoals.find((g) => g.templateId === 'vape_sessions'),
    [activeGoals],
  );

  const showChronoSummaries = useMemo(
    () =>
      LIFESTYLE_PRODUCT ||
      vapeAbstinenceMode ||
      activeGoals.some(
        (g) =>
          g.templateId === 'porn_abstinence' ||
          g.templateId === 'alcohol_limit' ||
          g.templateId === 'screen_free',
      ),
    [activeGoals, vapeAbstinenceMode],
  );

  const reloadCampOnFocus = useCallback(async () => {
    await refresh();
    const { goals: storeGoals, todayTracking: tracking } = useAppStore.getState();
    const active = storeGoals.filter((g) => g.status === 'active');
    const vapeG = active.find((g) => g.templateId === 'vape_sessions');
    let delayMin: number | null = null;
    let running = false;
    if (vapeG) {
      const { getVapeAdaptiveDashboard } = await import('@/src/domain/services/adaptiveChallengeService');
      const db = await getDb();
      const dash = await getVapeAdaptiveDashboard(db);
      if (dash.running) {
        running = true;
      } else {
        delayMin = delayMinutesForTier(dash.state.tierIndex);
      }
    }
    setVapeDelayMin(delayMin);
    setVapeRunning(running);
    const db = await getDb();
    if (LIFESTYLE_PRODUCT) {
      const pseudo = useAppStore.getState().profile?.pseudo;
      let layout = await loadHomeLayout(db);
      if (isAndroidInternalQaBuild() && pseudo === REDEMPTION_FIXTURE_PSEUDO) {
        layout = await ensureRedemptionAccueilMissionsVisible(db);
      }
      setHomeLayout(layout);
      await warmDailyQuestBlockForQa(db);
      setAccueilSectionsReady(true);
    }
  }, [refresh]);

  useFocusEffect(
    useCallback(() => {
      void reloadCampOnFocus();
    }, [reloadCampOnFocus]),
  );

  useEffect(() => {
    const wantsBundled = qaBundledFixture === '1' || qaPhaseEFixture === '1';
    if (!wantsBundled) return;
    const nonceKey = `${qaPhaseEFixture === '1' ? 'phase-e' : 'bundled'}:${qaRestoreNonce ?? '0'}`;
    if (bundledRestoreHandledNonce.current === nonceKey) return;
    bundledRestoreHandledNonce.current = nonceKey;
    setRedemptionQaReady(false);
    setBundledRestoreActive(true);
    void (async () => {
      try {
        const db = await getDb();
        if (qaPhaseEFixture === '1') {
          await restoreBundledRedemptionFixtureForPhaseE(db);
        } else {
          const applied = await restoreBundledRedemptionFixtureForced(db);
          if (!applied) {
            throw new Error('Fixture 90j — bootstrap désactivé ou échec silencieux.');
          }
        }
        const missionsLayout = await ensureRedemptionAccueilMissionsVisible(db, { force: true });
        setHomeLayout(missionsLayout);
        await reloadCampOnFocus();
        await warmDailyQuestBlockForQa(db);
        setRedemptionQaReady(true);
        router.setParams({
          qaBundledFixture: undefined,
          qaPhaseEFixture: undefined,
          qaRestoreNonce: undefined,
        } as Record<string, undefined>);
      } catch (err) {
        console.error('[qaBundledFixture]', err);
        try {
          const db = await getDb();
          const missionsLayout = await ensureRedemptionAccueilMissionsVisible(db, { force: true });
          setHomeLayout(missionsLayout);
          await reloadCampOnFocus();
          await warmDailyQuestBlockForQa(db);
          setRedemptionQaReady(true);
        } catch {
          setRedemptionQaReady(false);
        }
      } finally {
        setBundledRestoreActive(false);
      }
    })();
  }, [qaBundledFixture, qaPhaseEFixture, qaRestoreNonce, reloadCampOnFocus, router]);

  const runEnsureAccueilMissionsQa = useCallback(async () => {
    if (qaEnsureAccueilMissions !== '1') return;
    const nonceKey = `ensure:${qaRestoreNonce ?? '0'}`;
    if (ensureAccueilHandledNonce.current === nonceKey) return;
    ensureAccueilHandledNonce.current = nonceKey;
    try {
      const db = await getDb();
      const missionsLayout = await ensureRedemptionAccueilMissionsVisible(db, { force: true });
      setHomeLayout(missionsLayout);
      await reloadCampOnFocus();
      await warmDailyQuestBlockForQa(db);
      setRedemptionQaReady(true);
      router.setParams({
        qaEnsureAccueilMissions: undefined,
        qaRestoreNonce: undefined,
      } as Record<string, undefined>);
    } catch (err) {
      console.error('[qaEnsureAccueilMissions]', err);
      ensureAccueilHandledNonce.current = undefined;
    }
  }, [qaEnsureAccueilMissions, qaRestoreNonce, reloadCampOnFocus, router]);

  useEffect(() => {
    void runEnsureAccueilMissionsQa();
  }, [runEnsureAccueilMissionsQa]);

  useFocusEffect(
    useCallback(() => {
      void runEnsureAccueilMissionsQa();
    }, [runEnsureAccueilMissionsQa]),
  );

  useEffect(() => {
    if (campQaPhaseE !== 'done' && campQaPhaseE !== 'failed') return;
    void (async () => {
      try {
        if (campQaPhaseE === 'done') {
          await reloadCampOnFocus();
          setRedemptionQaReady(true);
        } else {
          setRedemptionQaReady(false);
        }
        router.setParams({ campQaPhaseE: undefined } as Record<string, undefined>);
      } catch (err) {
        console.error('[campQaPhaseE]', err);
      }
    })();
  }, [campQaPhaseE, reloadCampOnFocus, router]);

  const openDailyFromCamp = useCallback(
    (route: DailyOpenRoute) => {
      if (route.kind === 'category') {
        const q = new URLSearchParams();
        q.set('category', route.target);
        if (route.action) q.set('action', route.action);
        if (route.activityId) q.set('activityId', route.activityId);
        router.push(`/(tabs)/habits?${q.toString()}`);
        return;
      }
      if (route.instanceId) {
        router.push(objectivesHref({ instanceId: route.instanceId }));
        return;
      }
      router.push(LIFESTYLE_TABS.objectives);
    },
    [router],
  );

  const homeSectionTitle = (label: string, icon?: LucideIcon) =>
    LIFESTYLE_PRODUCT ? (
      <MasterpieceSectionHeader title={label} icon={icon} />
    ) : (
      <Text style={styles.sectionTitle}>{label}</Text>
    );

  const shortcutLabel: Record<string, string> = {
    objectives: 'Objectifs',
    habits: 'Habitudes',
    breathing: 'Respiration',
    stats: 'Bilan',
    journal: 'Journal',
    challenges: 'Chronos',
    routines: 'Routines',
  };

  const renderHomeSection = (id: HomeSectionId) => {
    switch (id) {
      case 'habits':
        return (
          <>
            {homeSectionTitle(HOME_SECTION_LABELS.habits, LayoutGrid)}
            {LIFESTYLE_PRODUCT ? (
              <MasterpieceCard>
                <View style={styles.habitRow}>
                  {HABIT_CATEGORIES.map((c) => (
                    <Pressable
                      key={c.id}
                      accessibilityRole="button"
                      accessibilityLabel={c.label}
                      onPress={() => router.push(habitsCategoryHref(c.id))}
                      style={({ pressed }) => [styles.habitChip, pressed && { opacity: 0.85 }]}
                    >
                      <HabitCategoryIcon categoryId={c.id} size={22} color={c.color} />
                      <Text style={styles.habitChipLabel} numberOfLines={1}>
                        {c.label}
                      </Text>
                    </Pressable>
                  ))}
                </View>
              </MasterpieceCard>
            ) : (
              <View style={styles.habitRow}>
                {HABIT_CATEGORIES.map((c) => (
                  <Pressable
                    key={c.id}
                    accessibilityRole="button"
                    accessibilityLabel={c.label}
                    onPress={() => router.push(habitsCategoryHref(c.id))}
                    style={({ pressed }) => [styles.habitChip, pressed && { opacity: 0.85 }]}
                  >
                    <HabitCategoryIcon categoryId={c.id} size={22} color={c.color} />
                    <Text style={styles.habitChipLabel} numberOfLines={1}>
                      {c.label}
                    </Text>
                  </Pressable>
                ))}
              </View>
            )}
          </>
        );
      case 'what_now':
        return null;
      case 'chronos':
        if (!showChronoSummaries) return null;
        return (
          <View style={styles.compactBlock}>
            {(!LIFESTYLE_PRODUCT || chronoSectionVisible) &&
            masterpieceDaVariantFor('camp') !== 'nocturne'
              ? homeSectionTitle(HOME_SECTION_LABELS.chronos, Timer)
              : null}
            <CampChronoSummaries
              showSectionTitle={!LIFESTYLE_PRODUCT}
              onHasVisibleContent={LIFESTYLE_PRODUCT ? setChronoSectionVisible : undefined}
            />
          </View>
        );
      case 'quick_actions':
        return (
          <>
            {homeSectionTitle(HOME_SECTION_LABELS.quick_actions, Zap)}
            <LifestyleQuickActions />
          </>
        );
      case 'priorities':
        return (
          <View style={styles.compactBlock} collapsable={false} testID="camp-section-priorities">
            {/* Keep the header in native flow as the async mission list above changes height. */}
            {LIFESTYLE_PRODUCT ? (
              <MasterpieceSectionHeader title={HOME_SECTION_LABELS.priorities} icon={Target} animateEntry={false} />
            ) : (
              homeSectionTitle(HOME_SECTION_LABELS.priorities, Target)
            )}
            {priorityGoals.length === 0 ? (
              <EmptyState title="Rien à suivre pour l'instant" hint="Ajoute une habitude depuis l'onglet Habitudes." />
            ) : (
              [...priorityGoals]
                .sort((a, b) => {
                  const sa = (todayTracking[a.id]?.status ?? 'unknown') as TrackingStatus;
                  const sb = (todayTracking[b.id]?.status ?? 'unknown') as TrackingStatus;
                  return (sa === 'unknown' ? 0 : 1) - (sb === 'unknown' ? 0 : 1);
                })
                .slice(0, 5)
                .map((g) => {
                  const tr = todayTracking[g.id];
                  const status = (tr?.status ?? 'unknown') as TrackingStatus;
                  const tpl = GOAL_TEMPLATES.find((t) => t.id === g.templateId);
                  const category = tpl?.category;
                  const displayTitle = publicGoalTitle(g);
                  return (
                    <Pressable key={g.id} onPress={() => router.push(LIFESTYLE_TABS.habits)} accessibilityRole="button">
                      <QuestCard
                        title={tpl ? CATEGORY_SHORT[category!] ?? displayTitle : displayTitle}
                        category={category}
                        status={status}
                        targetLabel={displayTitle}
                        valueLabel={todayStatusLabel(g, status, tr?.value != null)}
                        compact
                      />
                    </Pressable>
                  );
                })
            )}
            {priorityGoals.length > 5 ? (
              <SecondaryLink label="Tout voir dans Habitudes" onPress={() => router.push(LIFESTYLE_TABS.habits)} />
            ) : null}
          </View>
        );
      case 'missions':
        return LIFESTYLE_PRODUCT ? (
          <View
            testID="camp-section-missions"
            accessibilityLabel={HOME_SECTION_LABELS.missions}
          >
            {masterpieceDaVariantFor('camp') !== 'nocturne'
              ? homeSectionTitle(HOME_SECTION_LABELS.missions, Target)
              : null}
            {masterpieceDaVariantFor('camp') === 'nocturne' ? (
              <DailyQuestsBlock variant="compact" onOpenActivity={openDailyFromCamp} />
            ) : (
              <MasterpieceCard accentBorderColor={semantic.accent.interactive} style={{ paddingVertical: spacing.sm }}>
                <DailyQuestsBlock onOpenActivity={openDailyFromCamp} />
              </MasterpieceCard>
            )}
          </View>
        ) : (
          <CollapsibleSection title={HOME_SECTION_LABELS.missions} hint="Jusqu'à 3 réclamables" defaultOpen>
            <DailyQuestsBlock onOpenActivity={openDailyFromCamp} />
          </CollapsibleSection>
        );
      case 'routines':
        return LIFESTYLE_PRODUCT ? (
          <>
            {homeSectionTitle(HOME_SECTION_LABELS.routines, Repeat)}
            <MasterpieceCard accentBorderColor={semantic.feedback.success}>
              <LifestyleRoutinesPanel compact />
            </MasterpieceCard>
          </>
        ) : (
          <CollapsibleSection title={HOME_SECTION_LABELS.routines} hint="Étapes du jour" defaultOpen>
            <LifestyleRoutinesPanel compact />
          </CollapsibleSection>
        );
      case 'points_today':
        return (
          <>
            {homeSectionTitle(HOME_SECTION_LABELS.points_today, Star)}
            <MasterpieceCard accentBorderColor={semantic.accent.reward}>
              <LifestylePointsTodayCard />
            </MasterpieceCard>
          </>
        );
      case 'achievements':
        return (
          <View style={styles.compactBlock}>
            {homeSectionTitle(HOME_SECTION_LABELS.achievements, Star)}
            <SecondaryLink label="Voir les succès évolutifs" onPress={() => router.push('/achievements/lifestyle')} />
          </View>
        );
      case 'stats_summary':
        return (
          <>
            {homeSectionTitle(HOME_SECTION_LABELS.stats_summary, BarChart3)}
            <LifestyleStatsSummaryCard />
            {todayLabel ? <JournalWeekGlance today={todayLabel} /> : null}
          </>
        );
      case 'shortcuts':
        return (
          <>
            {homeSectionTitle(HOME_SECTION_LABELS.shortcuts, Link2)}
            <View style={styles.quickRow}>
              {homeLayout.shortcutIds.map((sid) => (
                <SecondaryLink
                  key={sid}
                  label={shortcutLabel[sid] ?? sid}
                  onPress={() => {
                    if (sid === 'routines') router.push('/routines');
                    else if (sid === 'breathing') router.push('/tools/breathing');
                    else if (sid === 'challenges') router.push('/tools/challenges');
                    else if (sid === 'journal') router.push(LIFESTYLE_TABS.journal);
                    else if (sid === 'stats') router.push(LIFESTYLE_TABS.stats);
                    else if (sid === 'habits') router.push(LIFESTYLE_TABS.habits);
                    else router.push(LIFESTYLE_TABS.objectives);
                  }}
                />
              ))}
            </View>
          </>
        );
      case 'tools':
        return (
          <CollapsibleSection title={HOME_SECTION_LABELS.tools} hint="Envie, respiration, chronos…">
            <View style={styles.quickRow}>
              <SecondaryLink label="Gérer une envie" onPress={() => router.push('/tools/urge')} />
              <SecondaryLink label="Défis chronométrés" onPress={() => router.push('/tools/challenges')} />
              <SecondaryLink label="Respiration" onPress={() => router.push('/tools/breathing')} />
            </View>
          </CollapsibleSection>
        );
      default:
        return null;
    }
  };

  const lifestyleSections = useMemo((): HomeSectionId[] | null => {
    if (!LIFESTYLE_PRODUCT) return null;
    const hidden = new Set(homeLayout.hiddenSections);
    const ordered = homeLayout.sectionOrder.filter((id) => !hidden.has(id));
    if (showChronoSummaries && !ordered.includes('chronos')) {
      return ['chronos', ...ordered];
    }
    return ordered;
  }, [homeLayout.hiddenSections, homeLayout.sectionOrder, showChronoSummaries]);

  const daVariant = masterpieceDaVariantFor('camp');
  const pilotCanvasSemantic = useMemo(() => buildMasterpieceSemanticTokens(themeId), [themeId]);
  const nocturneBg =
    daVariant === 'nocturne'
      ? { backgroundColor: hautesTerresPilotCanvas(pilotCanvasSemantic) }
      : undefined;

  const heroDateLabel = todayLabel
    ? new Date(`${todayLabel}T12:00:00`).toLocaleDateString('fr-FR', {
        weekday: 'long',
        day: 'numeric',
        month: 'long',
      })
    : String(localDateWithDayStart(new Date(), profile?.dayStartHour ?? 4, profile?.timezone));

  return (
    <MasterpieceDaProvider variant={daVariant}>
    <TabScrollView
      flushHorizontal
      style={nocturneBg}
      scrollTestID="lifestyle-camp-scroll"
      header={<TabWalletTitleBar title="Accueil" showBrandWordmark={daVariant === 'nocturne'} />}
    >
        <View>
          {bundledRestoreActive ? (
            <View testID="camp-qa-redemption-running" accessibilityLabel="camp-qa-redemption-running" />
          ) : null}
          {redemptionQaReady ? (
            <View testID="camp-qa-redemption-ready" accessibilityLabel="camp-qa-redemption-ready" />
          ) : null}
          {accueilSectionsReady ? (
            <View testID="camp-accueil-sections-ready" accessibilityLabel="camp-accueil-sections-ready" />
          ) : null}
          {LIFESTYLE_PRODUCT ? (
            daVariant === 'nocturne' ? (
              <HautesTerresHomeHero
                dateLabel={heroDateLabel}
                pseudo={profile?.pseudo ?? 'Bienvenue'}
                routineSummary={routineHeroSummary}
              />
            ) : (
              <MasterpieceHomeHero
                compact
                dateLabel={heroDateLabel}
                pseudo={profile?.pseudo ?? 'Bienvenue'}
                tagline="Missions · chronos · priorités"
              />
            )
          ) : (
            <View style={styles.heroOverlay}>
              <Text style={styles.dateLine}>
                {todayLabel
                  ? new Date(`${todayLabel}T12:00:00`).toLocaleDateString('fr-FR', {
                      weekday: 'long',
                      day: 'numeric',
                      month: 'long',
                    })
                  : localDateWithDayStart(new Date(), profile?.dayStartHour ?? 4, profile?.timezone)}
              </Text>
              <Text style={styles.pseudo}>{profile?.pseudo ?? 'Bienvenue'}</Text>
              <Text style={styles.welcomeLine}>Habitudes, objectifs et journal — hors ligne</Text>
            </View>
          )}
        </View>

        {lifestyleSections && accueilSectionsReady
          ? lifestyleSections.map((sectionId) => <View key={sectionId}>{renderHomeSection(sectionId)}</View>)
          : lifestyleSections
            ? null
            : (
            <>
              <Text style={styles.sectionTitle}>7 habitudes</Text>
              <View style={styles.habitRow}>
                {HABIT_CATEGORIES.map((c) => (
                  <Pressable
                    key={c.id}
                    accessibilityRole="button"
                    accessibilityLabel={c.label}
                    onPress={() => router.push(habitsCategoryHref(c.id))}
                    style={({ pressed }) => [styles.habitChip, pressed && { opacity: 0.85 }]}
                  >
                    <HabitCategoryIcon categoryId={c.id} size={22} color={c.color} />
                    <Text style={styles.habitChipLabel} numberOfLines={1}>
                      {c.label}
                    </Text>
                  </Pressable>
                ))}
              </View>
              {renderHomeSection('chronos')}
              {renderHomeSection('priorities')}
              {renderHomeSection('missions')}
              {renderHomeSection('shortcuts')}
              {renderHomeSection('tools')}
            </>
          )}
    </TabScrollView>
    </MasterpieceDaProvider>
  );
}
