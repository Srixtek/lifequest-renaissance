/**
 * Seed SQLite synthétique pour captures web (EXPO_PUBLIC_VISUAL_QA=1 uniquement).
 * N’affecte pas les builds Android prod sans ce flag.
 */
import type { Db } from '../data/db/client';
import { getVisualQaDb, requireVisualQaDatabase, VisualQaSeedRejectedError } from './visualQaDb';

export { VisualQaSeedRejectedError };
import * as profileRepo from '../data/db/repositories/profileRepo';
import * as goalRepo from '../data/db/repositories/goalRepo';
import * as rpgRepo from '../data/db/repositories/rpgRepo';
import * as kingdomRepo from '../data/db/repositories/kingdomRepo';
import { confirmForgeCraft } from '../domain/services/forgeEquipmentService';
import { confirmUnlockHeroSkill } from '../domain/services/heroSkillService';
import { createId } from '../utils/id';
import type { ClassId, GoalDefinition, GoalVersion } from '../domain/models/types';
import { GOAL_TEMPLATES } from '../data/content/goalTemplates';

export const VISUAL_QA_PROFILE_PSEUDO = 'Aventurier·ère QA';

let seedPromise: Promise<void> | null = null;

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

async function seedGoals(db: Db) {
  const existing = await goalRepo.listGoals(db);
  if (existing.length > 0) return;
  for (const [templateId, goalId] of [
    ['vape_sessions', 'qa_g_vape'],
    ['alcohol_limit', 'qa_g_alcohol'],
    ['sport_minutes', 'qa_g_sport'],
  ] as const) {
    const { goal, version } = templateGoal(templateId, goalId);
    await goalRepo.insertGoal(db, goal, version);
  }
}

async function seedKingdom(db: Db) {
  const now = '2026-12-01T12:00:00.000Z';
  await kingdomRepo.setBuildingLevel(db, 'forge', 2, now);
  await kingdomRepo.setBuildingLevel(db, 'bastion', 1, now);
  await kingdomRepo.setBuildingLevel(db, 'remparts', 2, now);
  await kingdomRepo.setBuildingLevel(db, 'training', 1, now);
}

async function seedEconomy(db: Db) {
  const bal = await rpgRepo.getGoldBalance(db);
  if (bal < 200) {
    await rpgRepo.addGold(db, 500, 'visual_qa_seed', `visual-qa-gold-${createId()}`, new Date().toISOString());
  }
  const ch = await rpgRepo.getCharacter(db);
  if (ch.level < 6) {
    await db.runAsync('UPDATE character_progress SET level = 6, total_xp = 420 WHERE id = 1');
  }
}

async function seedForge(db: Db) {
  for (const id of ['eq_dague_rustique', 'eq_cotte_emeraude']) {
    const row = await db.getFirstAsync<{ catalog_id: string }>(
      'SELECT catalog_id FROM forged_equipment WHERE catalog_id = ?',
      id,
    );
    if (!row) {
      await confirmForgeCraft(db, id);
    }
  }
}

async function seedSkills(db: Db, classId: ClassId) {
  const nodes =
    classId === 'rodeur'
      ? (['rod_1', 'rod_2'] as const)
      : classId === 'gardien'
        ? (['gar_1', 'gar_2'] as const)
        : classId === 'sage'
          ? (['sag_1', 'sag_2'] as const)
          : (['art_1', 'art_2'] as const);
  for (const nodeId of nodes) {
    await confirmUnlockHeroSkill(db, classId, nodeId);
  }
}

/**
 * Idempotent : profil QA + objectifs + royaume + forge si base vide ou profil QA.
 */
export async function ensureVisualQaSeed(classId: ClassId = 'rodeur', conn?: Db): Promise<void> {
  if (seedPromise && !conn) return seedPromise;
  const run = async () => {
    const db = conn ?? (await getVisualQaDb());
    await requireVisualQaDatabase(db);
    const profile = await profileRepo.getProfile(db);
    const mark = profile?.pseudo === VISUAL_QA_PROFILE_PSEUDO;
    if (!profile || !profile.onboardingDone || !mark) {
      await profileRepo.upsertProfile(db, {
        id: profile?.id ?? 'profile_visual_qa',
        pseudo: VISUAL_QA_PROFILE_PSEUDO,
        classId,
        tone: 'fantasy',
        dayStartHour: 4,
        timezone: 'Europe/Paris',
        createdAt: profile?.createdAt ?? '2026-12-01T08:00:00.000Z',
        onboardingDone: true,
      });
    }
    await seedGoals(db);
    await seedEconomy(db);
    await seedKingdom(db);
    await seedForge(db);
    await seedSkills(db, classId);
  };
  if (conn) return run();
  seedPromise = run();
  return seedPromise;
}