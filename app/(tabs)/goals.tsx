import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { BackHandler, Pressable, View, Text, StyleSheet } from 'react-native';
import { Body, Button, Chip, Field, TabScrollView } from '@/src/design-system/ui';
import { CollapsibleSection } from '@/src/design-system/CollapsibleSection';
import { spacing, typography, useThemedStyles } from '@/src/design-system/theme';
import { EmptyState, QuestCard } from '@/src/design-system/QuestCard';
import { completionRatio } from '@/src/domain/rules/xp';
import { useAppStore } from '@/src/state/appStore';
import { getDb } from '@/src/data/db/client';
import { confirmGoalDay, logGoalNumeric } from '@/src/domain/services/trackingService';
import {
  getVersionForDate,
  listTrackingInRange,
  setGoalStatus,
} from '@/src/data/db/repositories/goalRepo';
import { GOAL_TEMPLATES } from '@/src/data/content/goalTemplates';
import {
  DAILY_HABIT_NAV_CATEGORIES,
  HABIT_CATEGORY_BY_ID,
  PERSONNEL_HABIT_CATEGORY,
  activeCountLabel,
  groupGoalsByCategory,
} from '@/src/data/content/habitCategories';
import { HabitSetupFlow } from '@/src/design-system/HabitSetupFlow';
import { scheduleVersionUpdate } from '@/src/domain/services/goalLifecycleService';
import {
  countWeeklySuccessDays,
  weekBoundsMondaySunday,
} from '@/src/domain/rules/weeklyTracking';
import type { GoalDefinition, GoalKind, HabitCategoryId, TrackingStatus } from '@/src/domain/models/types';
import {
  kindRequiresNumericTarget,
  parseLogValue,
  usesNumericLog,
  validateCreationTarget,
} from '@/src/domain/rules/trackingStatus';
import { HELP_LINES, HEALTH_GUARDRAIL } from '@/src/data/content/helpLines';
import { Redirect, useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { LIFESTYLE_PRODUCT } from '@/src/config/lifestyleProduct';
import { masterpieceDaVariantFor } from '@/src/config/masterpieceVisualMode';
import { MasterpieceDaProvider } from '@/src/design-system/masterpiece/da/MasterpieceDaContext';
import { hautesTerresPilotCanvas } from '@/src/design-system/masterpiece/nocturne/nocturneSurfaces';
import {
  buildMasterpieceSemanticTokens,
  useMasterpieceSemanticTokens,
} from '@/src/design-system/masterpiece/semanticTokens';
import { useThemeStore } from '@/src/state/themeStore';
import { MasterpieceHabitsHub } from '@/src/design-system/masterpiece/MasterpieceHabitsHub';
import { MasterpieceHabitsWeekList } from '@/src/design-system/masterpiece/MasterpieceHabitsWeekList';
import {
  loadHabitsWeekOverview,
  type HabitsWeekOverview,
} from '@/src/domain/services/habitsWeekAggregateService';
import { MasterpieceCard } from '@/src/design-system/masterpiece/MasterpieceCard';
import { MasterpieceListRowContent } from '@/src/design-system/masterpiece/MasterpieceListRow';
import { MasterpieceField } from '@/src/design-system/masterpiece/MasterpieceField';
import { MasterpieceTrackerShell } from '@/src/design-system/masterpiece/MasterpieceTrackerShell';
import { challengeTypeForTemplate } from '@/src/domain/models/challengeSession';
import { presentHabitCard } from '@/src/domain/content/habitPresentation';
import { VapeTracker } from '@/src/design-system/VapeTracker';
import { PornTracker } from '@/src/design-system/PornTracker';
import { AlcoholTracker } from '@/src/design-system/AlcoholTracker';
import { SportTracker } from '@/src/design-system/SportTracker';
import { ProchesTracker } from '@/src/design-system/ProchesTracker';
import { DiversTracker } from '@/src/design-system/DiversTracker';
import { ScreenFreeTracker } from '@/src/design-system/ScreenFreeTracker';
import { PersonnelCategoryIntro } from '@/src/design-system/PersonnelCategoryIntro';
import { CustomHabitForm } from '@/src/design-system/CustomHabitForm';
import { CategoryHeader } from '@/src/design-system/CategoryHeader';
import { HabitCategoryIcon } from '@/src/design-system/HabitCategoryIcon';
import { TabWalletTitleBar } from '@/src/design-system/ux/TabWalletTitleBar';
import { DailyQuestsBlock } from '@/src/design-system/DailyQuestsBlock';
import { WeeklyQuestsBlock } from '@/src/design-system/WeeklyQuestsBlock';
import { OtherRenewableQuestsBlock } from '@/src/design-system/OtherRenewableQuestsBlock';
import { PersonalQuestsBlock } from '@/src/design-system/PersonalQuestsBlock';
import type { ActivityIntent, DailyOpenRoute } from '@/src/domain/services/dailyQuestNavigation';

const STATUS_FR: Record<TrackingStatus, string> = {
  unknown: 'Non renseigné',
  success: 'Réussi',
  partial: 'Partiel',
  miss: 'Écart',
  paused: 'En pause',
};

function displayStatus(goal: GoalDefinition, status: TrackingStatus, hasValue: boolean): string {
  if (goal.followWithoutXp && usesNumericLog(goal.kind)) {
    if (status === 'unknown' && !hasValue) return 'Non renseigné';
    if (hasValue || status !== 'unknown') return 'Renseigné';
  }
  return STATUS_FR[status];
}

export type GoalsTabMode = 'habitudes' | 'missions';

type GoalsTabScreenProps = {
  fixedMode?: GoalsTabMode;
  screenTitle?: string;
};

export function GoalsTabScreen({ fixedMode, screenTitle }: GoalsTabScreenProps) {
  const semantic = useMasterpieceSemanticTokens();
  const themeId = useThemeStore((s) => s.themeId);
  const pilotCanvasSemantic = useMemo(() => buildMasterpieceSemanticTokens(themeId), [themeId]);
  const daVariant =
    LIFESTYLE_PRODUCT && fixedMode === 'habitudes' ? masterpieceDaVariantFor('habits') : 'atelier';
  const habitsNocturneList = LIFESTYLE_PRODUCT && fixedMode === 'habitudes' && daVariant === 'nocturne';
  const nocturneBg =
    daVariant === 'nocturne'
      ? { backgroundColor: hautesTerresPilotCanvas(pilotCanvasSemantic) }
      : undefined;
  const styles = useThemedStyles((colors) => ({
  screenTitle: { ...typography.subtitle, color: colors.ink },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: spacing.sm,
    marginBottom: spacing.sm,
    marginTop: spacing.xs,
  },
  categoryTitle: { ...typography.title, color: colors.ink, marginBottom: spacing.sm },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    marginTop: spacing.xs,
    marginBottom: spacing.sm,
  },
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
  tileEmpty: { opacity: 0.6 },
  tileSymbol: { fontSize: 28, marginBottom: 2 },
  tileName: { ...typography.subtitle },
  tileCount: { ...typography.caption, color: colors.muted, marginTop: 2 },
  sectionHeading: {
    ...typography.subtitle,
    color: colors.ink,
    marginTop: spacing.lg,
    marginBottom: spacing.sm,
  },
  row: { flexDirection: 'row', flexWrap: 'wrap', marginTop: spacing.sm },
  manageRow: { flexDirection: 'row', flexWrap: 'wrap', marginTop: spacing.md, opacity: 0.9 },
  flash: { color: colors.ember, marginTop: spacing.sm },
  questionLine: {
    ...typography.body,
    color: colors.ink,
    marginTop: spacing.sm,
    marginBottom: spacing.xs,
  },
  note: {
    marginTop: spacing.sm,
    padding: spacing.sm,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.bg,
  },
  topRowChips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs,
    flexShrink: 1,
    justifyContent: 'flex-end',
  },
}));

  const router = useRouter();
  const params = useLocalSearchParams<{
    instanceId?: string | string[];
    habitCategory?: string | string[];
    category?: string | string[];
    mode?: string | string[];
    action?: string | string[];
    activityId?: string | string[];
  }>();
  const paramInstanceId = useMemo(() => {
    const raw = params.instanceId;
    if (!raw) return null;
    return Array.isArray(raw) ? raw[0] ?? null : raw;
  }, [params.instanceId]);
  const paramHabitCategory = useMemo(() => {
    const raw = params.habitCategory ?? params.category;
    const id = Array.isArray(raw) ? raw[0] : raw;
    if (!id) return null;
    return HABIT_CATEGORY_BY_ID[id as HabitCategoryId] ? (id as HabitCategoryId) : null;
  }, [params.habitCategory, params.category]);
  const paramAction = useMemo(() => {
    const raw = params.action;
    const a = Array.isArray(raw) ? raw[0] : raw;
    if (a === 'call' || a === 'session' || a === 'pick' || a === 'zero_day' || a === 'quick_call') return a === 'quick_call' ? 'call' : a;
    return null;
  }, [params.action]);
  const paramActivityId = useMemo(() => {
    const raw = params.activityId;
    return Array.isArray(raw) ? raw[0] : raw;
  }, [params.activityId]);
  const [visualHighlightId, setVisualHighlightId] = useState<string | null>(null);
  const [otherQuestsOpen, setOtherQuestsOpen] = useState(false);
  const scrollRef = useRef<{ scrollTo: (options: { y: number; animated?: boolean }) => void } | null>(null);
  const otherQuestsAnchorY = useRef(0);
  const goals = useAppStore((s) => s.goals);
  const today = useAppStore((s) => s.today);
  const todayTracking = useAppStore((s) => s.todayTracking);
  const refresh = useAppStore((s) => s.refresh);
  const [flash, setFlash] = useState<string | null>(null);
  const [draftValues, setDraftValues] = useState<Record<string, string>>({});
  const [versions, setVersions] = useState<
    Record<
      string,
      {
        unit: string | null;
        target: number | null;
        scheduleKind: 'daily' | 'weekly';
        weeklyTarget: number | null;
      }
    >
  >({});
  const [weeklyDone, setWeeklyDone] = useState<Record<string, number>>({});
  const [editTargetDraft, setEditTargetDraft] = useState<Record<string, string>>({});
  const [actionBusy, setActionBusy] = useState(false);
  const actionLockRef = useRef(false);
  const [categoryId, setCategoryId] = useState<HabitCategoryId | null>(null);
  const [mode, setMode] = useState<GoalsTabMode>(fixedMode ?? 'habitudes');
  useEffect(() => {
    if (fixedMode) setMode(fixedMode);
  }, [fixedMode]);
  const [chronoDefisOpen, setChronoDefisOpen] = useState(false);
  const [detailsOpen, setDetailsOpen] = useState<Record<string, boolean>>({});

  const activeGoals = useMemo(
    () => goals.filter((g) => g.status !== 'archived'),
    [goals],
  );
  const activeGoalIdsKey = useMemo(
    () => activeGoals.map((g) => g.id).sort().join('\0'),
    [activeGoals],
  );

  const goalsByCategory = useMemo(() => groupGoalsByCategory(activeGoals), [activeGoals]);

  const habitCategoryProgress = useMemo(() => {
    const out: Partial<Record<HabitCategoryId, { done: number; total: number }>> = {};
    for (const c of DAILY_HABIT_NAV_CATEGORIES) {
      const list = goalsByCategory[c.id] ?? [];
      let done = 0;
      for (const g of list) {
        const st = todayTracking[g.id]?.status;
        if (st === 'success' || st === 'partial') done += 1;
      }
      out[c.id] = { done, total: list.length };
    }
    return out;
  }, [goalsByCategory, todayTracking]);

  const [habitCategoryWeekSuccess, setHabitCategoryWeekSuccess] = useState<
    Partial<Record<HabitCategoryId, { done: number; target: number }>>
  >({});
  const [habitsWeekOverview, setHabitsWeekOverview] = useState<HabitsWeekOverview | null>(null);

  useFocusEffect(
    useCallback(() => {
      let alive = true;
      void (async () => {
        const db = await getDb();
        const { start, end } = weekBoundsMondaySunday(today);
        const out: Partial<Record<HabitCategoryId, { done: number; target: number }>> = {};
        for (const c of DAILY_HABIT_NAV_CATEGORIES) {
          const list = goalsByCategory[c.id] ?? [];
          if (!list.length) continue;
          let bestDone = 0;
          for (const g of list) {
            const events = await listTrackingInRange(db, g.id, start, end);
            const done = countWeeklySuccessDays(events, start, end);
            if (done > bestDone) bestDone = done;
          }
          out[c.id] = { done: bestDone, target: 7 };
        }
        if (alive) setHabitCategoryWeekSuccess(out);
      })();
      return () => {
        alive = false;
      };
    }, [today, goalsByCategory, activeGoalIdsKey]),
  );

  useFocusEffect(
    useCallback(() => {
      if (!habitsNocturneList || !today) {
        setHabitsWeekOverview(null);
        return;
      }
      let alive = true;
      void (async () => {
        const db = await getDb();
        const categoriesActiveToday = Object.values(habitCategoryProgress).filter(
          (p) => p && p.done > 0,
        ).length;
        const overview = await loadHabitsWeekOverview(db, today, goalsByCategory, categoriesActiveToday);
        if (alive) setHabitsWeekOverview(overview);
      })();
      return () => {
        alive = false;
      };
    }, [habitsNocturneList, today, goalsByCategory, habitCategoryProgress, activeGoalIdsKey]),
  );

  useFocusEffect(
    useCallback(() => {
      if (paramHabitCategory) {
        setMode('habitudes');
        setCategoryId(paramHabitCategory);
        if (paramAction === 'call' || paramAction === 'session' || paramAction === 'pick') {
          setActivityIntent({
            target: paramHabitCategory as ActivityIntent['target'],
            action: paramAction,
            activityId: paramActivityId,
            nonce: Date.now(),
          });
        }
        return undefined;
      }
      if (paramInstanceId) {
        setMode(fixedMode ?? 'missions');
        setCategoryId(null);
        setOtherQuestsOpen(true);
        setVisualHighlightId(paramInstanceId);
        const t = setTimeout(() => setVisualHighlightId(null), 5000);
        return () => clearTimeout(t);
      }
      if (fixedMode === 'habitudes') {
        setCategoryId(null);
        setActivityIntent(null);
      }
      return undefined;
    }, [fixedMode, paramInstanceId, paramHabitCategory, paramAction, paramActivityId]),
  );

  const [activityIntent, setActivityIntent] = useState<ActivityIntent | null>(null);
  useEffect(() => {
    if (activityIntent && categoryId !== activityIntent.target) setActivityIntent(null);
  }, [categoryId, activityIntent]);

  const openDailyActivity = useCallback((route: DailyOpenRoute) => {
    if (route.kind === 'category') {
      setActivityIntent(
        route.action
          ? { target: route.target, action: route.action, activityId: route.activityId, nonce: Date.now() }
          : null,
      );
      setCategoryId(route.target);
      setMode('habitudes');
      return;
    }
    if (route.kind === 'goals' && route.instanceId) {
      setOtherQuestsOpen(true);
      setVisualHighlightId(route.instanceId);
      setTimeout(() => setVisualHighlightId(null), 5000);
      setMode('missions');
      setCategoryId(null);
      router.setParams({ instanceId: route.instanceId });
      return;
    }
    if (route.instanceId) {
      setVisualHighlightId(route.instanceId);
      setTimeout(() => setVisualHighlightId(null), 5000);
      setMode('missions');
      setCategoryId(null);
      router.setParams({ instanceId: route.instanceId });
    }
  }, [router]);

  const scrollToHighlighted = useCallback((cardYInSection: number) => {
    const y = otherQuestsAnchorY.current + cardYInSection;
    scrollRef.current?.scrollTo({ y: Math.max(0, y - spacing.lg), animated: true });
  }, []);

  useFocusEffect(
    useCallback(() => {
      const sub = BackHandler.addEventListener('hardwareBackPress', () => {
        if (categoryId == null) return false;
        setCategoryId(null);
        return true;
      });
      return () => sub.remove();
    }, [categoryId]),
  );

  const templateNotes = useMemo(() => {
    const added = new Set(goals.map((g) => g.templateId).filter(Boolean));
    return GOAL_TEMPLATES.filter((t) => added.has(t.id));
  }, [goals]);

  const challengeGoals = useMemo(
    () =>
      activeGoals.filter((g) => {
        if (g.templateId === 'vape_sessions') return true;
        return challengeTypeForTemplate(g.templateId) != null;
      }),
    [activeGoals],
  );

  const vapeAbstinenceMode = useMemo(
    () => activeGoals.some((g) => g.templateId === 'vape_sessions' && g.kind === 'abstinence'),
    [activeGoals],
  );
  const pornAbstinenceMode = useMemo(
    () => activeGoals.some((g) => g.templateId === 'porn_abstinence' && g.kind === 'abstinence'),
    [activeGoals],
  );

  const showFeedback = (msg: string) => {
    setFlash(msg);
  };

  useEffect(() => {
    let cancelled = false;
    const goalsSnapshot = activeGoals;
    void (async () => {
      try {
        const db = await getDb();
        const next: Record<string, { unit: string | null; target: number | null; scheduleKind: 'daily' | 'weekly'; weeklyTarget: number | null }> = {};
        const weekly: Record<string, number> = {};
        const { start, end } = weekBoundsMondaySunday(today);
        for (const g of goalsSnapshot) {
          if (cancelled) return;
          const v = await getVersionForDate(db, g.id, today);
          next[g.id] = {
            unit: g.unit,
            target: v?.targetValue ?? null,
            scheduleKind: v?.scheduleKind ?? 'daily',
            weeklyTarget: v?.weeklyTargetCount ?? null,
          };
          if (v?.scheduleKind === 'weekly') {
            const rows = await listTrackingInRange(db, g.id, start, end);
            weekly[g.id] = countWeeklySuccessDays(rows, start, end);
          }
        }
        if (cancelled) return;
        setVersions(goalsSnapshot.length === 0 ? {} : next);
        setWeeklyDone(weekly);
      } catch {
        if (!cancelled) showFeedback('Chargement des cibles impossible.');
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [activeGoalIdsKey, today]);

  const refreshWeeklyForGoal = async (goalId: string) => {
    const db = await getDb();
    const v = await getVersionForDate(db, goalId, today);
    if (v?.scheduleKind !== 'weekly') return;
    const { start, end } = weekBoundsMondaySunday(today);
    const rows = await listTrackingInRange(db, goalId, start, end);
    setWeeklyDone((prev) => ({
      ...prev,
      [goalId]: countWeeklySuccessDays(rows, start, end),
    }));
  };

  const runAction = async (fn: () => Promise<void>) => {
    if (actionLockRef.current) return;
    actionLockRef.current = true;
    setActionBusy(true);
    try {
      await fn();
    } catch {
      showFeedback('Action impossible pour le moment.');
    } finally {
      actionLockRef.current = false;
      setActionBusy(false);
    }
  };

  const confirm = async (goalId: string, status: TrackingStatus, value: number | null = null) => {
    await runAction(async () => {
      const db = await getDb();
      const r = await confirmGoalDay(db, goalId, today, status, value);
      if (LIFESTYLE_PRODUCT) {
        if (status === 'unknown') {
          showFeedback(
            r.rewardUnchanged ? 'Statut : non renseigné (inchangé).' : 'Statut : non renseigné.',
          );
        } else if (r.duplicate) {
          showFeedback('Déjà enregistré pour aujourd\'hui — rien n\'a été modifié.');
        } else if (r.addedAfterSnapshot) {
          showFeedback('Enregistré — comptera à partir de demain (budget du jour figé).');
        } else if (r.legacyDay) {
          showFeedback(
            r.rewardUnchanged
              ? 'Enregistré — journée historique, inchangée.'
              : 'Enregistré — journée historique.',
          );
        } else {
          showFeedback('Enregistré pour aujourd\'hui.');
        }
        await refreshWeeklyForGoal(goalId);
        await refresh();
        return;
      }
      if (status === 'unknown') {
        if (r.xpDeltaCenti < 0) {
          showFeedback(`XP ajustée : -${Math.abs(r.xpGranted)}.`);
        } else if (r.rewardUnchanged) {
          showFeedback('Statut : non renseigné (récompense inchangée).');
        } else {
          showFeedback('Statut : non renseigné (0 XP, aucun éclat).');
        }
      } else if (r.legacyDay) {
        showFeedback(
          r.rewardUnchanged
            ? 'Enregistré — journée historique, récompense inchangée.'
            : 'Enregistré — journée historique (règles antérieures conservées).',
        );
      } else if (r.addedAfterSnapshot) {
        showFeedback(
          'Enregistré. Cet objectif comptera pour l\'XP à partir de demain (budget du jour déjà figé).',
        );
      } else if (r.duplicate) {
        showFeedback('Déjà enregistré pour aujourd\'hui — rien n\'a été modifié.');
      } else if (r.rewardUnchanged) {
        const shard = r.shardsGranted ? ' · +1 éclat de participation' : '';
        showFeedback(`Enregistré, récompense inchangée.${shard}`);
      } else if (r.xpDeltaCenti < 0) {
        const shard = r.shardsGranted ? ' · +1 éclat de participation' : '';
        showFeedback(`XP ajustée : -${Math.abs(r.xpGranted)}.${shard}`);
      } else if (r.xpGranted > 0) {
        const shard = r.shardsGranted ? ' · +1 éclat de participation' : '';
        showFeedback(`+${r.xpGranted} XP${shard}`);
      } else {
        const shard = r.shardsGranted ? ' · +1 éclat de participation' : '';
        showFeedback(`Enregistré.${shard}`);
      }
      await refreshWeeklyForGoal(goalId);
      await refresh();
    });
  };

  const saveNumeric = async (goal: GoalDefinition) => {
    await runAction(async () => {
      const raw = draftValues[goal.id] ?? '';
      const parsed = parseLogValue(raw);
      if (!parsed.ok) {
        showFeedback(parsed.error === 'Vide' ? 'Saisis une valeur (le vide n\'est pas zéro).' : parsed.error);
        return;
      }
      const db = await getDb();
      const r = await logGoalNumeric(db, goal.id, today, parsed.value);
      if (LIFESTYLE_PRODUCT) {
        if (r.addedAfterSnapshot) {
          showFeedback(`${STATUS_FR[r.status]} — comptera à partir de demain (budget du jour figé).`);
        } else if (goal.followWithoutXp || r.rewardUnchanged) {
          showFeedback(`Valeur ${parsed.value} enregistrée (${STATUS_FR[r.status]}).`);
        } else {
          showFeedback(`Valeur ${parsed.value} enregistrée (${STATUS_FR[r.status]}).`);
        }
        await refreshWeeklyForGoal(goal.id);
        await refresh();
        return;
      }
      if (r.addedAfterSnapshot) {
        showFeedback(
          `${STATUS_FR[r.status]} — objectif hors budget du jour, XP dès demain.`,
        );
      } else if (r.rewardUnchanged) {
        showFeedback(
          `Valeur ${parsed.value} (${STATUS_FR[r.status]}) — enregistré, récompense inchangée.`,
        );
      } else if (r.xpDeltaCenti < 0) {
        showFeedback(
          `Valeur ${parsed.value} (${STATUS_FR[r.status]}) — XP ajustée : -${Math.abs(r.xpGranted)}.`,
        );
      } else if (goal.followWithoutXp) {
        showFeedback(`Valeur ${parsed.value} enregistrée (suivi neutre).`);
      } else if (r.xpGranted > 0) {
        showFeedback(`Valeur ${parsed.value} (${STATUS_FR[r.status]}) · +${r.xpGranted} XP`);
      } else {
        showFeedback(`Valeur ${parsed.value} enregistrée (${STATUS_FR[r.status]}).`);
      }
      await refreshWeeklyForGoal(goal.id);
      await refresh();
    });
  };

  const applyTargetEdit = async (goalId: string, kind: GoalKind) => {
    await runAction(async () => {
      const raw = editTargetDraft[goalId] ?? '';
      const db = await getDb();
      const ver = versions[goalId];
      if (ver?.scheduleKind === 'weekly') {
        const w = Number(raw);
        if (!Number.isInteger(w) || w < 1 || w > 7) {
          showFeedback('Nombre de jours par semaine : entre 1 et 7.');
          return;
        }
        const { effectiveFrom } = await scheduleVersionUpdate(db, goalId, today, {
          weeklyTargetCount: w,
        });
        showFeedback(`Objectif hebdo mis à jour — effet à partir du ${effectiveFrom}.`);
      } else {
        const check = validateCreationTarget(kind, raw);
        if (!check.ok) {
          showFeedback(check.error);
          return;
        }
        if (check.value == null) {
          showFeedback('Un repère numérique est requis.');
          return;
        }
        const { effectiveFrom } = await scheduleVersionUpdate(db, goalId, today, {
          targetValue: check.value,
        });
        showFeedback(`Objectif mis à jour — effet à partir du ${effectiveFrom} (historique inchangé).`);
      }
      await refresh();
    });
  };

  const binaryAbstinence = (g: GoalDefinition) => g.kind === 'abstinence';
  const binaryHabit = (g: GoalDefinition) =>
    g.kind === 'habit' && versions[g.id]?.scheduleKind !== 'weekly';
  const binaryWeeklyHabit = (g: GoalDefinition) =>
    g.kind === 'habit' && versions[g.id]?.scheduleKind === 'weekly';

  const toggleDetails = (goalId: string) => {
    setDetailsOpen((d) => ({ ...d, [goalId]: !d[goalId] }));
  };

  const inCategory = mode === 'habitudes' && categoryId != null;
  const categoryDef = categoryId ? HABIT_CATEGORY_BY_ID[categoryId] : null;
  const categoryTrackGoals = useMemo(() => {
    if (!categoryId) return [];
    let list = goalsByCategory[categoryId];
    if (categoryId === 'vape') {
      list = list.filter((g) => g.templateId !== 'vape_sessions');
    }
    if (categoryId === 'personnel') {
      const hasFreq = list.some((g) => g.templateId === 'freq_regulation');
      if (!hasFreq) list = list.filter((g) => g.templateId !== 'freq_regulation');
    }
    return list;
  }, [categoryId, goalsByCategory]);

  const goalsToRender =
    mode === 'missions'
      ? []
      : chronoDefisOpen && !inCategory
        ? challengeGoals
        : categoryTrackGoals;

  const wrapLifestyleTracker = (node: ReactNode) => {
    if (!LIFESTYLE_PRODUCT || !categoryDef) return node;
    return (
      <MasterpieceTrackerShell
        title={categoryDef.label}
        categoryId={categoryDef.id}
        accentColor={categoryDef.color}
      >
        {node}
      </MasterpieceTrackerShell>
    );
  };

  const categoryHeader =
    inCategory && categoryDef ? (
      <CategoryHeader
        title={categoryDef.label}
        categoryId={categoryDef.id}
        onBack={() => {
          setCategoryId(null);
          setActivityIntent(null);
          router.setParams({ category: undefined, habitCategory: undefined } as Record<string, undefined>);
        }}
        onSettings={() => router.push('/settings')}
      />
    ) : null;

  const listTitle =
    screenTitle ?? (fixedMode === 'missions' ? 'Objectifs' : fixedMode === 'habitudes' ? 'Habitudes' : 'Quêtes');

  const scrollHeader =
    categoryHeader != null ? (
      categoryHeader
    ) : (
      <TabWalletTitleBar title={listTitle} showBrandWordmark={habitsNocturneList} />
    );

  return (
    <MasterpieceDaProvider variant={daVariant}>
    <TabScrollView
      scrollRef={scrollRef}
      header={scrollHeader}
      style={nocturneBg}
      scrollTestID={
        LIFESTYLE_PRODUCT && mode === 'habitudes' && !inCategory ? 'habit-hub-scroll' : undefined
      }
    >
        {inCategory && categoryDef ? (
          <>
            {categoryId === 'vape'
              ? wrapLifestyleTracker(<VapeTracker abstinenceMode={vapeAbstinenceMode} />)
              : null}
            {categoryId === 'alcool' ? wrapLifestyleTracker(<AlcoholTracker />) : null}
            {categoryId === 'sport'
              ? wrapLifestyleTracker(
                  <SportTracker intent={activityIntent?.target === 'sport' ? activityIntent : null} />,
                )
              : null}
            {categoryId === 'proches'
              ? wrapLifestyleTracker(
                  <ProchesTracker intent={activityIntent?.target === 'proches' ? activityIntent : null} />,
                )
              : null}
            {categoryId === 'sans_ecran' ? wrapLifestyleTracker(<ScreenFreeTracker />) : null}
            {categoryId === 'porn'
              ? wrapLifestyleTracker(<PornTracker abstinenceMode={pornAbstinenceMode} />)
              : null}
            {categoryId === 'personnel' ? <PersonnelCategoryIntro /> : null}
            {categoryId === 'divers'
              ? wrapLifestyleTracker(
                  <DiversTracker intent={activityIntent?.target === 'divers' ? activityIntent : null} />,
                )
              : null}
          </>
        ) : !fixedMode ? (
          <View style={styles.topRow}>
            <Text style={styles.screenTitle}>Quêtes</Text>
            <View style={styles.topRowChips}>
              <Chip label="Habitudes" selected={mode === 'habitudes'} onPress={() => setMode('habitudes')} />
              <Chip label="Missions" selected={mode === 'missions'} onPress={() => setMode('missions')} />
            </View>
          </View>
        ) : null}
        {flash ? <Text style={styles.flash}>{flash}</Text> : null}

        {(fixedMode === undefined || fixedMode === 'habitudes') && mode === 'habitudes' && !inCategory ? (
          LIFESTYLE_PRODUCT ? (
            <>
            {habitsNocturneList && habitsWeekOverview ? (
              <MasterpieceHabitsWeekList
                overview={habitsWeekOverview}
                onSelect={(id) => setCategoryId(id)}
              />
            ) : (
              <MasterpieceHabitsHub
                categories={DAILY_HABIT_NAV_CATEGORIES}
                goalsByCategory={goalsByCategory}
                activeCountLabel={activeCountLabel}
                categoryProgress={habitCategoryProgress}
                categoryWeekSuccess={habitCategoryWeekSuccess}
                onSelect={(id) => setCategoryId(id)}
              />
            )}
            <MasterpieceCard>
              <Text style={styles.screenTitle}>Habitude personnalisée</Text>
              <Body muted>Création directe — rangée dans la catégorie choisie (pas seulement Paramètres).</Body>
              <CustomHabitForm onCreated={refresh} />
            </MasterpieceCard>
            </>
          ) : (
          <View style={styles.grid}>
            {DAILY_HABIT_NAV_CATEGORIES.map((c) => {
              const count = goalsByCategory[c.id].length;
              return (
                <Pressable
                  key={c.id}
                  accessibilityRole="button"
                  accessibilityLabel={`${c.label}, ${activeCountLabel(count)}`}
                  onPress={() => setCategoryId(c.id)}
                  style={({ pressed }) => [
                    styles.tile,
                    { borderColor: c.color },
                    count === 0 && styles.tileEmpty,
                    pressed && { opacity: 0.85 },
                  ]}
                >
                  <HabitCategoryIcon categoryId={c.id} size={28} color={c.color} />
                  <Text style={[styles.tileName, { color: c.color }]} numberOfLines={1}>
                    {c.label}
                  </Text>
                  <Text style={styles.tileCount}>{activeCountLabel(count)}</Text>
                </Pressable>
              );
            })}
            {!LIFESTYLE_PRODUCT ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`${PERSONNEL_HABIT_CATEGORY.label}, ${activeCountLabel(goalsByCategory.personnel.length)}`}
                onPress={() => setCategoryId('personnel')}
                style={({ pressed }) => [
                  styles.tile,
                  { borderColor: PERSONNEL_HABIT_CATEGORY.color },
                  goalsByCategory.personnel.length === 0 && styles.tileEmpty,
                  pressed && { opacity: 0.85 },
                ]}
              >
                <HabitCategoryIcon categoryId="personnel" size={28} color={PERSONNEL_HABIT_CATEGORY.color} />
                <Text style={[styles.tileName, { color: PERSONNEL_HABIT_CATEGORY.color }]} numberOfLines={1}>
                  {PERSONNEL_HABIT_CATEGORY.label}
                </Text>
                <Text style={styles.tileCount}>{activeCountLabel(goalsByCategory.personnel.length)}</Text>
              </Pressable>
            ) : null}
          </View>
          )
        ) : null}

        {(fixedMode === undefined || fixedMode === 'habitudes') && mode === 'habitudes' && !inCategory ? (
          <CollapsibleSection title="Ajouter une habitude" hint="Modèles guidés" defaultOpen={false}>
            <HabitSetupFlow disabled={actionBusy} onFeedback={showFeedback} onDone={refresh} />
          </CollapsibleSection>
        ) : null}

        {(fixedMode === undefined || fixedMode === 'habitudes') && mode === 'habitudes' && !inCategory ? (
          <CollapsibleSection
            title="Défis chronométrés"
            hint="Vape, respiration, sport…"
            defaultOpen={false}
            open={chronoDefisOpen}
            onOpenChange={setChronoDefisOpen}
          >
            <Body muted>Défis liés à tes habitudes actives — pas de mission or ici.</Body>
          </CollapsibleSection>
        ) : null}

        {(fixedMode === undefined || fixedMode === 'missions') && mode === 'missions' && !inCategory ? (
          <DailyQuestsBlock onOpenActivity={openDailyActivity} />
        ) : null}

        {(fixedMode === undefined || fixedMode === 'missions') && mode === 'missions' && !inCategory ? (
          <PersonalQuestsBlock />
        ) : null}

        {(fixedMode === undefined || fixedMode === 'missions') && mode === 'missions' && !inCategory ? (
          <WeeklyQuestsBlock onOpenActivity={openDailyActivity} today={today} />
        ) : null}

        {(fixedMode === undefined || fixedMode === 'missions') && mode === 'missions' && !inCategory ? (
          <View
            onLayout={(e) => {
              otherQuestsAnchorY.current = e.nativeEvent.layout.y;
            }}
          >
            <OtherRenewableQuestsBlock
              highlightInstanceId={visualHighlightId}
              sectionOpen={otherQuestsOpen}
              onSectionOpenChange={setOtherQuestsOpen}
              onHighlightLayout={scrollToHighlighted}
              onHighlightConsumed={() => router.setParams({ instanceId: undefined })}
            />
          </View>
        ) : null}

        {((chronoDefisOpen && mode === 'habitudes' && !inCategory) ||
          (inCategory &&
            categoryId !== 'alcool' &&
            categoryId !== 'sport' &&
            categoryId !== 'proches' &&
            categoryId !== 'divers' &&
            categoryId !== 'sans_ecran' &&
            categoryId !== 'personnel' &&
            categoryId !== 'porn')) &&
        goalsToRender.length === 0 ? (
          <EmptyState
            title={chronoDefisOpen && !inCategory ? 'Aucun défi disponible' : 'Aucune habitude ici'}
            hint={
              chronoDefisOpen && !inCategory
                ? 'Active une habitude avec défi (ex. vape) depuis Habitudes.'
                : 'Ajoute un modèle guidé ci-dessous, ou crée une habitude personnalisée sur cet écran.'
            }
          />
        ) : null}

        {mode === 'habitudes' && inCategory && goalsToRender.length > 0 ? (
          <Text style={styles.sectionHeading}>
            {categoryId === 'sport' ? 'Mes habitudes Sport' : 'Suivi du jour'}
          </Text>
        ) : null}

        {goalsToRender.map((g) => {
          const tr = todayTracking[g.id];
          const rawStatus = g.status === 'paused' ? 'paused' : (tr?.status ?? 'unknown');
          const status = rawStatus;
          const statusLabel = displayStatus(g, rawStatus, tr?.value != null);
          const ver = versions[g.id];
          const numeric = usesNumericLog(g.kind);
          const tpl = GOAL_TEMPLATES.find((t) => t.id === g.templateId);
          const initialDraft =
            draftValues[g.id] ?? (tr?.value != null ? String(tr.value) : '');
          const presentation = presentHabitCard(
            g,
            ver
              ? {
                  unit: g.unit,
                  target: ver.target,
                  scheduleKind: ver.scheduleKind,
                  weeklyTarget: ver.weeklyTarget,
                }
              : undefined,
            tr ? { status: rawStatus, value: tr.value, note: tr.note } : undefined,
            weeklyDone[g.id] ?? 0,
          );
          const progress =
            !g.followWithoutXp &&
            ver?.target != null &&
            tr?.value != null &&
            rawStatus !== 'unknown'
              ? completionRatio(status, g.kind, tr.value, ver.target)
              : undefined;
          const challengeType = challengeTypeForTemplate(g.templateId);
          const displayTitle = presentation.title;

          const showTrackControls = mode === 'habitudes' && (inCategory || !chronoDefisOpen);
          const showChallengeCtas = mode === 'habitudes' && chronoDefisOpen && !inCategory;
          const masterpieceHabitRow =
            LIFESTYLE_PRODUCT && mode === 'habitudes' && inCategory && categoryDef;
          const habitSubtitle = [
            statusLabel,
            presentation.objectiveLine,
            presentation.todayValueLabel ? `Aujourd'hui : ${presentation.todayValueLabel}` : null,
          ]
            .filter(Boolean)
            .join(' · ');

          const questCard = (
            <QuestCard
              title={displayTitle}
              category={tpl?.category}
              status={status}
              statusLabel={statusLabel}
              targetLabel={presentation.objectiveLine}
              valueLabel={presentation.todayValueLabel}
              progress={progress}
              showHeader={!masterpieceHabitRow}
              embedded={!!masterpieceHabitRow}
            >
              {showChallengeCtas && g.templateId === 'vape_sessions' ? (
                <Button
                  label="Ouvrir mes défis vape"
                  onPress={() => router.push('/tools/vape-adaptive')}
                  disabled={actionBusy}
                />
              ) : null}
              {showChallengeCtas && challengeType && g.templateId !== 'vape_sessions' ? (
                <Button
                  label="Lancer le défi chronométré"
                  onPress={() => router.push(`/tools/challenges?type=${challengeType}`)}
                  disabled={actionBusy}
                />
              ) : null}

              {!showTrackControls ? null : (
                <>
              {!presentation.suppressDailyQuestion ? (
                <Text style={styles.questionLine}>{presentation.dailyQuestion}</Text>
              ) : null}
              {presentation.breathingManualNote ? (
                <View style={styles.note}>
                  <Body muted>{presentation.breathingManualNote}</Body>
                </View>
              ) : null}
              {tpl?.neutralNote ? (
                <View style={styles.note}>
                  <Body>{tpl.neutralNote}</Body>
                </View>
              ) : null}
              {presentation.trackerRecordedHint ? (
                <View style={styles.note}>
                  <Body muted>{presentation.trackerRecordedHint}</Body>
                </View>
              ) : null}

              {g.status !== 'paused' && numeric && !presentation.suppressNumericLog ? (
                <>
                  {LIFESTYLE_PRODUCT ? (
                    <MasterpieceField
                      value={initialDraft}
                      onChangeText={(t) => setDraftValues((d) => ({ ...d, [g.id]: t }))}
                      placeholder={presentation.inputPlaceholder}
                      keyboardType="decimal-pad"
                      accessibilityLabel={presentation.inputAccessibilityLabel}
                    />
                  ) : (
                    <Field
                      value={initialDraft}
                      onChangeText={(t) => setDraftValues((d) => ({ ...d, [g.id]: t }))}
                      placeholder={presentation.inputPlaceholder}
                      keyboardType="decimal-pad"
                      accessibilityLabel={presentation.inputAccessibilityLabel}
                    />
                  )}
                  <Button
                    label={presentation.primaryLogLabel}
                    onPress={() => saveNumeric(g)}
                    variant="primary"
                    disabled={actionBusy}
                  />
                </>
              ) : null}

              {presentation.weeklyHint ? <Body muted>{presentation.weeklyHint}</Body> : null}

              {g.status !== 'paused' &&
              !presentation.suppressBinaryConfirmation &&
              (binaryHabit(g) || binaryAbstinence(g) || binaryWeeklyHabit(g)) ? (
                <>
                  {presentation.binaryPrompt ? (
                    <Body muted>{presentation.binaryPrompt}</Body>
                  ) : null}
                  <View style={styles.row}>
                    {binaryAbstinence(g) || binaryWeeklyHabit(g) || binaryHabit(g) ? (
                      <>
                        <Chip
                          label={presentation.binarySuccessLabel}
                          selected={status === 'success'}
                          onPress={() => {
                            if (binaryAbstinence(g)) void confirm(g.id, 'success', 0);
                            else void confirm(g.id, 'success');
                          }}
                        />
                        <Chip
                          label={presentation.binaryMissLabel}
                          selected={status === 'miss'}
                          onPress={() => {
                            if (binaryAbstinence(g)) void confirm(g.id, 'miss', 1);
                            else void confirm(g.id, 'miss');
                          }}
                        />
                      </>
                    ) : null}
                    <Chip
                      label="Non renseigné"
                      selected={status === 'unknown'}
                      onPress={() => confirm(g.id, 'unknown', null)}
                    />
                  </View>
                </>
              ) : null}

              {detailsOpen[g.id] ? (
                <>
                  {(kindRequiresNumericTarget(g.kind) || ver?.scheduleKind === 'weekly') && g.status !== 'paused' ? (
                    <View style={styles.note}>
                      <Body>{presentation.editTargetTitle}</Body>
                      <Field
                        value={editTargetDraft[g.id] ?? (ver?.weeklyTarget != null ? String(ver.weeklyTarget) : ver?.target != null ? String(ver.target) : '')}
                        onChangeText={(t) => setEditTargetDraft((d) => ({ ...d, [g.id]: t }))}
                        keyboardType="decimal-pad"
                        placeholder={presentation.editTargetPlaceholder}
                      />
                      <Button
                        label={presentation.editTargetSaveLabel}
                        variant="secondary"
                        disabled={actionBusy}
                        onPress={() => void applyTargetEdit(g.id, g.kind)}
                      />
                    </View>
                  ) : null}
                  <Body muted>{presentation.pauseHint}</Body>
                  <Body muted>{presentation.archiveHint}</Body>
                  <View style={styles.manageRow}>
                    <Chip
                      label={g.status === 'paused' ? 'Reprendre' : 'Pause'}
                      onPress={() => {
                        void runAction(async () => {
                          const db = await getDb();
                          await setGoalStatus(db, g.id, g.status === 'paused' ? 'active' : 'paused');
                          await refresh();
                        });
                      }}
                    />
                    <Chip
                      label="Archiver"
                      onPress={() => {
                        void runAction(async () => {
                          const db = await getDb();
                          await setGoalStatus(db, g.id, 'archived');
                          showFeedback('Archivé — l\'historique est conservé.');
                          await refresh();
                        });
                      }}
                    />
                  </View>
                </>
              ) : null}
              <Button
                label={
                  detailsOpen[g.id] ? presentation.settingsToggleOpen : presentation.settingsToggleClosed
                }
                variant="ghost"
                onPress={() => toggleDetails(g.id)}
                disabled={actionBusy}
              />
                </>
              )}
            </QuestCard>
          );

          if (masterpieceHabitRow) {
            return (
              <MasterpieceCard key={g.id}>
                <MasterpieceListRowContent
                  title={displayTitle}
                  subtitle={habitSubtitle}
                  accentColor={categoryDef.color}
                  leading={<HabitCategoryIcon categoryId={categoryDef.id} size={28} color={categoryDef.color} />}
                />
                {questCard}
              </MasterpieceCard>
            );
          }

          return (
            <View key={g.id}>
              {questCard}
            </View>
          );
        })}

        {templateNotes.some((t) => t.alcoholSafety || t.nicotineNote) ? (
          <CollapsibleSection title="Infos santé" hint="Nicotine, alcool, garde-fous" defaultOpen={false}>
            <Body muted>{HEALTH_GUARDRAIL}</Body>
            <Button label="Lire les précautions détaillées" variant="ghost" compact onPress={() => router.push('/info/sante')} />
          </CollapsibleSection>
        ) : null}

    </TabScrollView>
    </MasterpieceDaProvider>
  );
}

export default function GoalsLegacyRedirectScreen() {
  const params = useLocalSearchParams<{
    instanceId?: string | string[];
    habitCategory?: string | string[];
    category?: string | string[];
    mode?: string | string[];
  }>();
  if (!LIFESTYLE_PRODUCT) {
    return <GoalsTabScreen />;
  }
  const rawInstance = params.instanceId;
  const instanceId = Array.isArray(rawInstance) ? rawInstance[0] : rawInstance;
  const rawMode = params.mode;
  const mode = Array.isArray(rawMode) ? rawMode[0] : rawMode;
  const rawCat = params.habitCategory ?? params.category;
  const category = Array.isArray(rawCat) ? rawCat[0] : rawCat;
  if (instanceId || mode === 'missions') {
    return (
      <Redirect
        href={{
          pathname: '/(tabs)/objectives',
          params: {
            ...(instanceId ? { instanceId } : {}),
            ...(category ? { category, habitCategory: category } : {}),
          },
        }}
      />
    );
  }
  return (
    <Redirect
      href={{
        pathname: '/(tabs)/habits',
        params: category ? { category, habitCategory: category } : {},
      }}
    />
  );
}
