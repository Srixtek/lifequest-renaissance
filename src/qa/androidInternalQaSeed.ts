/**
 * Seed SQLite synthétique pour APK internalqa (EXPO_PUBLIC_ANDROID_INTERNAL_QA=1).
 * Jamais activé sur le package personnel ni sur visual QA web.
 */
import type { Db } from '../data/db/client';
import { getDb, isInternalQaDatabase } from '../data/db/client';
import { isAndroidInternalQaBuild } from '../data/db/dbIdentity';
import * as profileRepo from '../data/db/repositories/profileRepo';
import * as goalRepo from '../data/db/repositories/goalRepo';
import * as rpgRepo from '../data/db/repositories/rpgRepo';
import * as kingdomRepo from '../data/db/repositories/kingdomRepo';
import { confirmForgeCraft } from '../domain/services/forgeEquipmentService';
import { confirmUnlockHeroSkill } from '../domain/services/heroSkillService';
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

async function seedSevenHabits(db: Db) {
  const existing = await goalRepo.listGoals(db);
  if (existing.length >= 7) return;
  for (const [templateId, goalId] of SEVEN_HABIT_TEMPLATES) {
    const already = existing.some((g) => g.id === goalId);
    if (already) continue;
    const { goal, version } = templateGoal(templateId, goalId);
    await goalRepo.insertGoal(db, goal, version);
  }
}

async function seedKingdom(db: Db) {
  const now = '2026-12-01T12:00:00.000Z';
  await kingdomRepo.setBuildingLevel(db, 'forge', 2, now);
  await kingdomRepo.setBuildingLevel(db, 'bastion', 1, now);
  await kingdomRepo.setBuildingLevel(db, 'remparts', 1, now);
  await kingdomRepo.setBuildingLevel(db, 'training', 1, now);
}

async function seedEconomy(db: Db) {
  const bal = await rpgRepo.getGoldBalance(db);
  if (bal < 120) {
    await rpgRepo.addGold(db, 200, 'internal_qa_seed', `internal-qa-gold-${createId()}`, new Date().toISOString());
  }
}

async function seedForgeAndSkills(db: Db, classId: ClassId) {
  for (const id of ['eq_dague_rustique']) {
    const row = await db.getFirstAsync<{ catalog_id: string }>(
      'SELECT catalog_id FROM forged_equipment WHERE catalog_id = ?',
      id,
    );
    if (!row) await confirmForgeCraft(db, id);
  }
  await confirmUnlockHeroSkill(db, classId, classId === 'rodeur' ? 'rod_1' : 'gar_1');
}

/**
 * Idempotent : profil QA + 7 habitudes + royaume + or pour smoke émulateur.
 */
export async function ensureAndroidInternalQaSeed(classId: ClassId = 'rodeur', conn?: Db): Promise<void> {
  if (seedPromise && !conn) return seedPromise;
  const run = async () => {
    const db = conn ?? (await getDb());
    await requireInternalQaDatabase(db);
    const profile = await profileRepo.getProfile(db);
    const mark = profile?.pseudo === INTERNAL_QA_PROFILE_PSEUDO;
    if (!profile || !profile.onboardingDone || !mark) {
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
    await seedEconomy(db);
    await seedKingdom(db);
    await seedForgeAndSkills(db, classId);
  };
  if (conn) return run();
  seedPromise = run();
  return seedPromise;
}