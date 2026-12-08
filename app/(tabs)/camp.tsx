import { useCallback, useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { Body, SecondaryLink, TabScrollView } from '@/src/design-system/ui';
import { CollapsibleSection } from '@/src/design-system/CollapsibleSection';
import { spacing, typography, useThemedStyles } from '@/src/design-system/theme';
import { NextChallengeCard } from '@/src/design-system/NextChallengeCard';
import { EmptyState, QuestCard } from '@/src/design-system/QuestCard';
import { CATEGORY_SHORT } from '@/src/design-system/categoryLabels';
import { GOAL_TEMPLATES } from '@/src/data/content/goalTemplates';
import { useAppStore } from '@/src/state/appStore';
import type { GoalDefinition, TrackingStatus } from '@/src/domain/models/types';
import { publicGoalTitle } from '@/src/domain/content/goalDisplay';
import { getDb } from '@/src/data/db/client';
import { buildWhatToDoNow, type WhatToDoNow } from '@/src/domain/services/whatToDoNowService';
import { habitsCategoryHref, objectivesHref, LIFESTYLE_TABS } from '@/src/navigation/lifestyleTabPaths';
import { delayMinutesForTier } from '@/src/domain/content/vapeChallengeDefs';
import { CampChronoSummaries } from '@/src/design-system/CampChronoSummaries';
import { TabWalletTitleBar } from '@/src/design-system/ux/TabWalletTitleBar';
import { HABIT_CATEGORIES } from '@/src/data/content/habitCategories';
import { HabitCategoryIcon } from '@/src/design-system/HabitCategoryIcon';
import { DailyQuestsBlock } from '@/src/design-system/DailyQuestsBlock';
import type { DailyOpenRoute } from '@/src/domain/services/dailyQuestNavigation';
import { LIFESTYLE_PRODUCT } from '@/src/config/lifestyleProduct';
import { localDateWithDayStart } from '@/src/domain/rules/dates';
import { LifestyleAchievementsGrid } from '@/src/design-system/LifestyleAchievementsGrid';
import { LifestyleQuickActions } from '@/src/design-system/LifestyleQuickActions';
import { LifestyleRoutinesPanel } from '@/src/design-system/LifestyleRoutinesPanel';
import { LifestylePointsTodayCard } from '@/src/design-system/LifestylePointsTodayCard';
import { LifestyleStatsSummaryCard } from '@/src/design-system/LifestyleStatsSummaryCard';
import {
  DEFAULT_HOME_LAYOUT,
  HOME_SECTION_LABELS,
  loadHomeLayout,
  type HomeSectionId,
  type LifestyleHomeLayout,
} from '@/src/domain/services/lifestyleHomeLayoutService';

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

export default function CampScreen() {
  const styles = useThemedStyles((colors) => ({
  settingsBtn: {
    position: 'absolute',
    top: spacing.sm,
    right: spacing.lg,
    minHeight: 44,
    paddingHorizontal: spacing.md,
    justifyContent: 'center',
    borderRadius: 22,
    backgroundColor: colors.bgElevated,
    borderWidth: 1,
    borderColor: colors.lineBright,
  },
  settingsBtnText: { ...typography.caption, color: colors.ink, fontWeight: '700' },
  heroOverlay: {
    marginTop: -spacing.md,
    paddingTop: 0,
    marginBottom: spacing.xs,
  },
  realm: { ...typography.label, color: colors.gold },
  pseudo: { ...typography.hero, color: colors.ink, marginTop: 4 },
  welcomeLine: { ...typography.caption, color: colors.muted, marginTop: 2, marginBottom: spacing.xs },
  dateLine: { ...typography.caption, color: colors.muted, marginBottom: spacing.xs },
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
    borderColor: colors.line,
  },
  habitChipLabel: { ...typography.caption, fontSize: 10, marginTop: 2, textAlign: 'center' },
}));

  const router = useRouter();
  const profile = useAppStore((s) => s.profile);
  const goals = useAppStore((s) => s.goals);
  const todayTracking = useAppStore((s) => s.todayTracking);
  const refresh = useAppStore((s) => s.refresh);
  const todayLabel = useAppStore((s) => s.today);
  const [vapeDelayMin, setVapeDelayMin] = useState<number | null>(null);
  const [vapeRunning, setVapeRunning] = useState(false);
  const [whatToDo, setWhatToDo] = useState<WhatToDoNow | null>(null);
  const [homeLayout, setHomeLayout] = useState<LifestyleHomeLayout>(DEFAULT_HOME_LAYOUT);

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
    const w = await buildWhatToDoNow(db, {
      activeGoals: active,
      todayTracking: tracking,
      vapeDelayMin: delayMin,
      vapeRunning: running,
    });
    setWhatToDo(w);
    if (LIFESTYLE_PRODUCT) {
      setHomeLayout(await loadHomeLayout(db));
    }
  }, [refresh]);

  useFocusEffect(
    useCallback(() => {
      void reloadCampOnFocus();
    }, [reloadCampOnFocus]),
  );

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

  const onWhatToDo = useCallback(() => {
    if (!whatToDo) return;
    const r = whatToDo.route;
    if (r.kind === 'vape-adaptive') {
      router.push('/tools/vape-adaptive');
    } else if (r.kind === 'challenges') {
      router.push(`/tools/challenges?type=${r.challengeType}`);
    } else if (r.kind === 'goals') {
      router.push(r.instanceId ? objectivesHref({ instanceId: r.instanceId }) : LIFESTYLE_TABS.objectives);
    } else {
      router.push(LIFESTYLE_TABS.home);
    }
  }, [whatToDo, router]);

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
            <Text style={styles.sectionTitle}>{HOME_SECTION_LABELS.habits}</Text>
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
          </>
        );
      case 'what_now':
        return (
          <View style={styles.compactBlock}>
            <Text style={styles.sectionTitle}>{HOME_SECTION_LABELS.what_now}</Text>
            <NextChallengeCard
              title={whatToDo?.title ?? '…'}
              subtitle={whatToDo?.subtitle ?? ''}
              targetLine={whatToDo?.targetLine}
              ctaLabel={whatToDo?.cta ?? 'Voir les objectifs'}
              onPress={onWhatToDo}
              empty={whatToDo?.kind === 'idle'}
            />
          </View>
        );
      case 'chronos':
        return showChronoSummaries ? (
          <View style={styles.compactBlock}>
            <Text style={styles.sectionTitle}>{HOME_SECTION_LABELS.chronos}</Text>
            <CampChronoSummaries />
          </View>
        ) : null;
      case 'quick_actions':
        return (
          <>
            <Text style={styles.sectionTitle}>{HOME_SECTION_LABELS.quick_actions}</Text>
            <LifestyleQuickActions />
          </>
        );
      case 'priorities':
        return (
          <View style={styles.compactBlock}>
            <Text style={styles.sectionTitle}>{HOME_SECTION_LABELS.priorities}</Text>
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
        return (
          <CollapsibleSection title={HOME_SECTION_LABELS.missions} hint="Jusqu'à 3 réclamables" defaultOpen>
            <DailyQuestsBlock onOpenActivity={openDailyFromCamp} />
          </CollapsibleSection>
        );
      case 'routines':
        return (
          <CollapsibleSection title={HOME_SECTION_LABELS.routines} hint="Étapes du jour" defaultOpen>
            <LifestyleRoutinesPanel compact />
          </CollapsibleSection>
        );
      case 'points_today':
        return (
          <>
            <Text style={styles.sectionTitle}>{HOME_SECTION_LABELS.points_today}</Text>
            <LifestylePointsTodayCard />
          </>
        );
      case 'achievements':
        return (
          <CollapsibleSection title={HOME_SECTION_LABELS.achievements} hint="Grille compacte" defaultOpen={false}>
            <LifestyleAchievementsGrid compact />
          </CollapsibleSection>
        );
      case 'stats_summary':
        return (
          <>
            <Text style={styles.sectionTitle}>{HOME_SECTION_LABELS.stats_summary}</Text>
            <LifestyleStatsSummaryCard />
          </>
        );
      case 'shortcuts':
        return (
          <>
            <Text style={styles.sectionTitle}>{HOME_SECTION_LABELS.shortcuts}</Text>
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

  const lifestyleSections = LIFESTYLE_PRODUCT
    ? homeLayout.sectionOrder.filter((id) => !homeLayout.hiddenSections.includes(id))
    : null;

  return (
    <TabScrollView
      safeTop
      flushHorizontal
      header={<TabWalletTitleBar title="Accueil" />}
    >
        <View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Ouvrir les paramètres"
            onPress={() => router.push('/settings')}
            style={({ pressed }) => [styles.settingsBtn, pressed && { opacity: 0.8 }]}
          >
            <Text style={styles.settingsBtnText}>⚙ Paramètres</Text>
          </Pressable>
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
        </View>

        {lifestyleSections
          ? lifestyleSections.map((sectionId) => <View key={sectionId}>{renderHomeSection(sectionId)}</View>)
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
              {renderHomeSection('what_now')}
              {renderHomeSection('chronos')}
              {renderHomeSection('priorities')}
              {renderHomeSection('missions')}
              {renderHomeSection('shortcuts')}
              {renderHomeSection('tools')}
            </>
          )}
    </TabScrollView>
  );
}
