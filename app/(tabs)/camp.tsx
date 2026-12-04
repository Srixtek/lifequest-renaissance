import { useCallback, useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { Body, SecondaryLink, TabScrollView } from '@/src/design-system/ui';
import { CollapsibleSection } from '@/src/design-system/CollapsibleSection';
import { spacing, typography, useThemedStyles } from '@/src/design-system/theme';
import { ForestScene } from '@/src/design-system/ForestScene';
import { NextChallengeCard } from '@/src/design-system/NextChallengeCard';
import { EmptyState, QuestCard } from '@/src/design-system/QuestCard';
import { CATEGORY_SHORT } from '@/src/design-system/categoryLabels';
import { GOAL_TEMPLATES } from '@/src/data/content/goalTemplates';
import { useAppStore } from '@/src/state/appStore';
import type { GoalDefinition, TrackingStatus } from '@/src/domain/models/types';
import { publicGoalTitle } from '@/src/domain/content/goalDisplay';
import { getDb } from '@/src/data/db/client';
import { upgradeCamp } from '@/src/domain/services/adventureService';
import { buildWhatToDoNow, type WhatToDoNow } from '@/src/domain/services/whatToDoNowService';
import { delayMinutesForTier } from '@/src/domain/content/vapeChallengeDefs';
import { CampChronoSummaries } from '@/src/design-system/CampChronoSummaries';
import { TabWalletTitleBar } from '@/src/design-system/ux/TabWalletTitleBar';
import { HABIT_CATEGORIES } from '@/src/data/content/habitCategories';
import { HabitCategoryIcon } from '@/src/design-system/HabitCategoryIcon';
import { DailyQuestsBlock } from '@/src/design-system/DailyQuestsBlock';
import type { DailyOpenRoute } from '@/src/domain/services/dailyQuestNavigation';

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
    backgroundColor: 'rgba(7, 15, 14, 0.75)',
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
  const [vapeDelayMin, setVapeDelayMin] = useState<number | null>(null);
  const [vapeRunning, setVapeRunning] = useState(false);
  const [campMsg, setCampMsg] = useState<string | null>(null);
  const [whatToDo, setWhatToDo] = useState<WhatToDoNow | null>(null);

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
  }, [refresh]);

  useFocusEffect(
    useCallback(() => {
      void reloadCampOnFocus();
    }, [reloadCampOnFocus]),
  );

  const openDailyFromCamp = useCallback(
    (route: DailyOpenRoute) => {
      const q = new URLSearchParams();
      if (route.kind === 'category') {
        q.set('category', route.target);
        if (route.action) q.set('action', route.action);
        if (route.activityId) q.set('activityId', route.activityId);
        router.push(`/(tabs)/goals?${q.toString()}`);
        return;
      }
      if (route.instanceId) q.set('instanceId', route.instanceId);
      const qs = q.toString();
      router.push(qs ? `/(tabs)/goals?${qs}` : '/(tabs)/goals?mode=missions');
    },
    [router],
  );

  const onWhatToDo = useCallback(() => {
    if (!whatToDo) return;
    const r = whatToDo.route;
    if (r.kind === 'adventure') {
      const q = new URLSearchParams();
      if (r.instanceId) q.set('instanceId', r.instanceId);
      const qs = q.toString();
      router.push(qs ? `/(tabs)/adventure?${qs}` : '/(tabs)/adventure');
    } else if (r.kind === 'vape-adaptive') {
      router.push('/tools/vape-adaptive');
    } else if (r.kind === 'challenges') {
      router.push(`/tools/challenges?type=${r.challengeType}`);
    } else if (r.kind === 'goals') {
      const q = new URLSearchParams();
      if (r.instanceId) q.set('instanceId', r.instanceId);
      const qs = q.toString();
      router.push(qs ? `/(tabs)/goals?${qs}` : '/(tabs)/goals');
    } else {
      router.push('/(tabs)/camp');
    }
  }, [whatToDo, router]);

  return (
    <TabScrollView
      safeTop
      flushHorizontal
      header={<TabWalletTitleBar title="Accueil" />}
    >
        <View>
          <ForestScene />
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Ouvrir les paramètres"
            onPress={() => router.push('/settings')}
            style={({ pressed }) => [styles.settingsBtn, pressed && { opacity: 0.8 }]}
          >
            <Text style={styles.settingsBtnText}>⚙ Paramètres</Text>
          </Pressable>
          <View style={styles.heroOverlay}>
            <Text style={styles.realm}>Eloria</Text>
            <Text style={styles.welcomeLine}>Vie réelle — quêtes et habitudes du jour</Text>
          </View>
        </View>

        <Text style={styles.sectionTitle}>7 habitudes</Text>
        <View style={styles.habitRow}>
          {HABIT_CATEGORIES.map((c) => (
            <Pressable
              key={c.id}
              accessibilityRole="button"
              accessibilityLabel={c.label}
              onPress={() => router.push(`/(tabs)/goals?category=${c.id}`)}
              style={({ pressed }) => [styles.habitChip, pressed && { opacity: 0.85 }]}
            >
              <HabitCategoryIcon categoryId={c.id} size={22} color={c.color} />
              <Text style={styles.habitChipLabel} numberOfLines={1}>
                {c.label}
              </Text>
            </Pressable>
          ))}
        </View>

        <View style={styles.compactBlock}>
          <Text style={styles.sectionTitle}>Que faire maintenant ?</Text>
          <NextChallengeCard
            title={whatToDo?.title ?? '…'}
            subtitle={whatToDo?.subtitle ?? ''}
            targetLine={whatToDo?.targetLine}
            ctaLabel={whatToDo?.cta ?? 'Voir les quêtes'}
            onPress={onWhatToDo}
            empty={whatToDo?.kind === 'idle'}
          />
          <Text style={[styles.sectionTitle, { marginTop: spacing.xs }]}>
            {showChronoSummaries ? 'Chronos & priorités du jour' : 'Priorités du jour'}
          </Text>
          {showChronoSummaries ? <CampChronoSummaries /> : null}
        {priorityGoals.length === 0 ? (
          <EmptyState
            title="Rien à suivre pour l'instant"
            hint="Ajoute une habitude depuis l'onglet Quêtes."
          />
        ) : (
          [...priorityGoals]
            .sort((a, b) => {
              const sa = (todayTracking[a.id]?.status ?? 'unknown') as TrackingStatus;
              const sb = (todayTracking[b.id]?.status ?? 'unknown') as TrackingStatus;
              const ua = sa === 'unknown' ? 0 : 1;
              const ub = sb === 'unknown' ? 0 : 1;
              return ua - ub;
            })
            .slice(0, 5)
            .map((g) => {
            const tr = todayTracking[g.id];
            const status = (tr?.status ?? 'unknown') as TrackingStatus;
            const tpl = GOAL_TEMPLATES.find((t) => t.id === g.templateId);
            const category = tpl?.category;
            const displayTitle = publicGoalTitle(g);
            return (
              <Pressable
                key={g.id}
                onPress={() => router.push('/(tabs)/goals')}
                accessibilityRole="button"
              >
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
          <SecondaryLink label="Tout voir dans Quêtes" onPress={() => router.push('/(tabs)/goals')} />
        ) : null}
        </View>

        <CollapsibleSection title="Missions du jour" hint="Réclamables, en cours, disponibles" defaultOpen={false}>
          <DailyQuestsBlock onOpenActivity={openDailyFromCamp} />
        </CollapsibleSection>

        <Text style={styles.sectionTitle}>Raccourcis</Text>
        <View style={styles.quickRow}>
          <SecondaryLink label="Quêtes" onPress={() => router.push('/(tabs)/goals')} />
          <SecondaryLink label="Respiration" onPress={() => router.push('/tools/breathing')} />
          {!showChronoSummaries ? (
            <SecondaryLink label="Chronos" onPress={() => router.push('/tools/challenges')} />
          ) : null}
          <SecondaryLink label="Bilan" onPress={() => router.push('/(tabs)/stats')} />
        </View>
        <View style={styles.quickRow}>
          <SecondaryLink label="Journal" onPress={() => router.push('/journal')} />
          {vapeGoal && !showChronoSummaries ? (
            <SecondaryLink label="Défis vape" onPress={() => router.push('/tools/vape-adaptive')} />
          ) : null}
        </View>

        <CollapsibleSection title="Outils & camp" hint="Envie, amélioration du camp…">
          <View style={styles.quickRow}>
            <SecondaryLink label="Gérer une envie" onPress={() => router.push('/tools/urge')} />
            <SecondaryLink label="Défis chronométrés" onPress={() => router.push('/tools/challenges')} />
          </View>
          <View style={[styles.quickRow, { marginTop: spacing.sm }]}>
            <SecondaryLink
              label="Améliorer le camp"
              onPress={async () => {
                const db = await getDb();
                const r = await upgradeCamp(db);
                setCampMsg(r.message);
                await refresh();
              }}
            />
          </View>
          {campMsg ? (
            <View style={{ marginTop: spacing.sm }}>
              <Body muted>{campMsg}</Body>
            </View>
          ) : null}
        </CollapsibleSection>
    </TabScrollView>
  );
}
