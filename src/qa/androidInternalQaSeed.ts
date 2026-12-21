/**
 * Seed SQLite synthétique pour APK internalqa (EXPO_PUBLIC_ANDROID_INTERNAL_QA=1).
 * Jamais activé sur le package personnel ni sur visual QA web.
 */
import type { Db } from '../data/db/client';
import { getDb, isInternalQaDatabase } from '../data/db/client';
import { isAndroidInternalQaBuild } from '../data/db/dbIdentity';
import * as profileRepo from '../data/db/repositories/profileRepo';
import * as goalRepo from '../data/db/repositories/goalRepo';
import { LIFESTYLE_PRODUCT } from '../config/lifestyleProduct';
import { wasVoluntaryReset } from '../domain/services/lifestyleDataResetService';
import { ensureBundledRedemptionFixture } from './bundledRedemptionGateFixture';
import { GOAL_TEMPLATES } from '../data/content/goalTemplates';
import { createId } from '../utils/id';
import type { ClassId, GoalDefinition, GoalVersion } from '../domain/models/types';

export const INTERNAL_QA_PROFILE_PSEUDO = 'Acceptance Android QA';

export class AndroidInternalQaSeedRejectedError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'AndroidInternalQaSeedRejectedError';
  }
}

async function requireInternalQaDatabase(db: Db): Promise<void> {
  if (!isAndroidInternalQaBuild()) {
    throw new AndroidInternalQaSeedRejectedError(
      'Le seed internal QA exige EXPO_PUBLIC_ANDROID_INTERNAL_QA=1 sur le build internalqa.',
    );
  }
  if (!(await isInternalQaDatabase(db))) {
    throw new AndroidInternalQaSeedRejectedError('Refus : connexion SQLite hors base internal QA isolée.');
  }
}

function templateGoal(templateId: string, goalId: string): { goal: GoalDefinition; version: GoalVersion } {
  const tpl = GOAL_TEMPLATES.find((t) => t.id === templateId);
  if (!tpl) throw new Error(`template ${templateId}`);
  return {
    goal: {
      id: goalId,
      title: tpl.title,
      kind: tpl.kind,
      unit: tpl.unit,
      weight: 1,
      status: 'active',
      templateId: tpl.id,
      sensitive: !!tpl.sensitive,
      followWithoutXp: false,
      categoryId: null,
      createdAt: '2026-12-01T08:00:00.000Z',
    },
    version: {
      id: `gv_${goalId}`,
      goalId,
      version: 1,
      tier: tpl.defaultTier,
      targetValue: tpl.targetValue,
      scheduleKind: tpl.scheduleKind,
      weeklyTargetCount: tpl.weeklyTargetCount,
      notes: null,
      effectiveFrom: '2026-01-01',
      effectiveTo: null,
    },
  };
}

const SEVEN_HABIT_TEMPLATES: readonly [string, string][] = [
  ['vape_sessions', 'iqa_g_vape'],
  ['alcohol_limit', 'iqa_g_alcohol'],
  ['sport_minutes', 'iqa_g_sport'],
  ['call_family', 'iqa_g_proches'],
  ['screen_free', 'iqa_g_sans_ecran'],
  ['porn_abstinence', 'iqa_g_porn'],
  ['breathing5', 'iqa_g_divers'],
];

let seedPromise: Promise<void> | null = null;

function isFreshInternalQaGoalSet(goals: Awaited<ReturnType<typeof goalRepo.listGoals>>): boolean {
  if (goals.length === 0) return true;
  const qaIds = new Set(SEVEN_HABIT_TEMPLATES.map(([, id]) => id));
  return goals.every((g) => qaIds.has(g.id));
}

async function seedSevenHabits(db: Db) {
  const existing = await goalRepo.listGoals(db);
  if (!isFreshInternalQaGoalSet(existing)) return;
  if (existing.length >= 7) return;
  for (const [templateId, goalId] of SEVEN_HABIT_TEMPLATES) {
    const already = existing.some((g) => g.id === goalId);
    if (already) continue;
    const { goal, version } = templateGoal(templateId, goalId);
    await goalRepo.insertGoal(db, goal, version);
  }
}

/**
 * Idempotent : profil QA + 7 habitudes (Lifestyle : pas d’or / royaume / forge au redémarrage).
 */
export async function ensureAndroidInternalQaSeed(classId: ClassId = 'rodeur', conn?: Db): Promise<void> {
  if (seedPromise && !conn) return seedPromise;
  const run = async () => {
    const db = conn ?? (await getDb());
    await requireInternalQaDatabase(db);
    if (await wasVoluntaryReset(db)) return;
    if (await ensureBundledRedemptionFixture(db)) {
      if (LIFESTYLE_PRODUCT) {
        const { getDailyQuestBlock } = await import('../domain/services/dailyQuestService');
        await getDailyQuestBlock(db);
      }
      return;
    }
    const profile = await profileRepo.getProfile(db);
    const mark = profile?.pseudo === INTERNAL_QA_PROFILE_PSEUDO;
    const maySeedProfile = !profile || mark;
    if (maySeedProfile && (!profile || !profile.onboardingDone || !mark)) {
      await profileRepo.upsertProfile(db, {
        id: profile?.id ?? 'profile_internal_qa',
        pseudo: INTERNAL_QA_PROFILE_PSEUDO,
        classId,
        tone: 'fantasy',
        dayStartHour: 4,
        timezone: 'Europe/Paris',
        createdAt: profile?.createdAt ?? '2026-12-01T08:00:00.000Z',
        onboardingDone: true,
      });
    }
    await seedSevenHabits(db);
    if (LIFESTYLE_PRODUCT) {
      const { getDailyQuestBlock } = await import('../domain/services/dailyQuestService');
      await getDailyQuestBlock(db);
    }
    if (!LIFESTYLE_PRODUCT) {
      const { seedRpgProgression } = await import('./androidInternalQaSeedRpgLegacy');
      await seedRpgProgression(db, classId);
    }
  };
  if (conn) return run();
  seedPromise = run();
  return seedPromise;
}