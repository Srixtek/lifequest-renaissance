import type { Db } from '../../data/db/client';
import { HABIT_CATEGORIES, PERSONNEL_HABIT_CATEGORY } from '../../data/content/habitCategories';
import type { HabitCategoryId } from '../../domain/models/types';
import { addJournalEntry } from '../../domain/services/toolsService';
import {
  activatePersonalQuest,
  createPersonalQuest,
  startPersonalQuestTimer,
} from '../../domain/services/personalQuestService';
import {
  completeRoutineStep,
  createRoutine,
  getOrStartRun,
  setRoutineStatus,
  tryCompleteRoutine,
  weekdayMaskForDays,
} from '../../domain/services/lifestyleRoutineService';
import { saveHomeLayout } from '../../domain/services/lifestyleHomeLayoutService';
import {
  claimLifestyleAchievementStars,
  evaluateLifestyleAchievements,
} from '../../domain/services/lifestyleAchievementService';
import { confirmDiversActivity } from '../../domain/services/diversTrackerService';
import * as profileRepo from '../../data/db/repositories/profileRepo';
import * as routinesRepo from '../../data/db/repositories/lifestyleRoutinesRepo';
import { createId } from '../../utils/id';
import { addDays } from '../../domain/rules/dates';

const TZ = 'Europe/Paris';
const ANCHOR_END = '2026-09-30';

const CATEGORY_TEMPLATE: Record<HabitCategoryId, string> = {
  vape: 'vape_sessions',
  alcool: 'alcohol_limit',
  sport: 'sport_minutes',
  proches: 'call_family',
  sans_ecran: 'screen_free',
  porn: 'porn_abstinence',
  divers: 'breathing5',
  personnel: 'freq_regulation',
};

export type LifestyleRedemptionFixtureStats = {
  pointsTotal: number;
  goalCount: number;
  journalEntries: number;
  routineCompletedRuns: number;
  achievementUnlocks: number;
  categoriesWithGoals: number;
  personalQuestRunning: boolean;
  homeLayoutCustom: boolean;
};

async function sumLifestylePoints(db: Db): Promise<number> {
  const r = await db.getFirstAsync<{ s: number }>(
    `SELECT COALESCE(SUM(amount), 0) AS s FROM lifestyle_points_ledger`,
  );
  return Number(r?.s ?? 0);
}

export async function seedLifestyleRedemptionFixture(db: Db): Promise<LifestyleRedemptionFixtureStats> {
  const at = '2026-06-01T08:00:00.000Z';
  await profileRepo.upsertProfile(db, {
    id: 'redemption',
    pseudo: 'Fixture90j',
    classId: 'rodeur',
    tone: 'sobre',
    dayStartHour: 4,
    timezone: TZ,
    createdAt: at,
    onboardingDone: true,
  });

  const picker = [...HABIT_CATEGORIES, PERSONNEL_HABIT_CATEGORY];
  for (const cat of picker) {
    const gid = `g_${cat.id}`;
    const tid = CATEGORY_TEMPLATE[cat.id];
    await db.runAsync(
      `INSERT OR REPLACE INTO goal_definitions
       (id, title, kind, unit, weight, status, template_id, sensitive, follow_without_xp, created_at, category_id)
       VALUES (?, ?, 'boolean', 'day', 1, 'active', ?, 0, 0, ?, ?)`,
      gid,
      cat.label,
      tid,
      at,
      cat.id,
    );
    await db.runAsync(
      `INSERT OR REPLACE INTO goal_versions
       (id, goal_id, version, tier, target_value, schedule_kind, weekly_target_count, notes, effective_from, effective_to)
       VALUES (?, ?, 1, 'normal', NULL, 'daily', NULL, NULL, '2026-06-01', NULL)`,
      `gv_${cat.id}`,
      gid,
    );
  }

  await db.runAsync(
    `INSERT INTO lifestyle_points_ledger
     (id, amount, category, origin, evidence_key, idempotency_key, scale_version, occurred_at, created_at)
     VALUES (?, 84, 'mission', 'Fixture redemption', 'fixture:points', 'fixture:points:v1', 1, ?, ?)`,
    createId('lpt'),
    `${ANCHOR_END}T12:00:00.000Z`,
    `${ANCHOR_END}T12:00:00.000Z`,
  );
  await db.runAsync(
    `INSERT INTO lifestyle_points_ledger
     (id, amount, category, origin, evidence_key, idempotency_key, scale_version, occurred_at, created_at)
     VALUES (?, 66, 'habit', 'Fixture habitude', 'fixture:habit', 'fixture:habit:v1', 1, ?, ?)`,
    createId('lpt'),
    '2026-08-15T10:00:00.000Z',
    '2026-08-15T10:00:00.000Z',
  );

  let journalEntries = 0;
  for (let i = 0; i < 90; i += 3) {
    const d = addDays('2026-07-02', i);
    if (d > ANCHOR_END) break;
    await addJournalEntry(db, d, `Journal fixture jour ${d}`, null);
    journalEntries += 1;
  }

  const routineActive = await createRoutine(db, {
    name: 'Matin actif',
    icon: '☀️',
    color: '#6B8F71',
    weekdaysMask: weekdayMaskForDays([0, 1, 2, 3, 4, 5, 6]),
    steps: [{ stepType: 'confirm', title: 'Hydratation' }],
  });
  const routineDone = await createRoutine(db, {
    name: 'Soir terminée',
    icon: '🌙',
    color: '#4F86C6',
    weekdaysMask: weekdayMaskForDays([0, 1, 2, 3, 4, 5, 6]),
    steps: [
      { stepType: 'confirm', title: 'Bilan' },
      { stepType: 'confirm', title: 'Lecture' },
    ],
  });
  await setRoutineStatus(db, routineDone, 'archived');

  let routineCompletedRuns = 0;
  for (let i = 0; i < 30; i += 5) {
    const d = addDays('2026-07-05', i);
    const run = await getOrStartRun(db, routineDone, d);
    const steps = await routinesRepo.listSteps(db, routineDone);
    for (const s of steps) {
      await completeRoutineStep(db, run.id, s.id, { localDate: d, step: s, skipProof: true });
    }
    if (await tryCompleteRoutine(db, run.id, routineDone)) routineCompletedRuns += 1;
  }
  const activeRun = await getOrStartRun(db, routineActive, ANCHOR_END);
  const activeStep = (await routinesRepo.listSteps(db, routineActive))[0]!;
  await completeRoutineStep(db, activeRun.id, activeStep.id, {
    localDate: ANCHOR_END,
    step: activeStep,
    skipProof: true,
  });

  const personal = await createPersonalQuest(db, {
    kind: 'once',
    title: 'Respiration fixture',
    validationKind: 'persistent_timer',
    difficulty: 'facile',
    timerTargetSec: 300,
  });
  if (!personal.ok) throw new Error('personal quest');
  const act = await activatePersonalQuest(db, personal.id, {
    timeZone: TZ,
    dayStartHour: 4,
    now: new Date(`${ANCHOR_END}T09:00:00.000Z`),
  });
  if (!act.ok) throw new Error('activate personal');
  await startPersonalQuestTimer(db, act.instanceId, { now: new Date(`${ANCHOR_END}T09:05:00.000Z`) });

  const div = await confirmDiversActivity(db, 'pet_care', createId('dreq'), {
    allowCatalog: true,
    explicitNew: true,
    timeZone: TZ,
    dayStartHour: 4,
    now: new Date('2026-08-01T11:00:00.000Z'),
  });
  if (!div.ok) throw new Error(`divers seed: ${div.code ?? 'failed'}`);

  await evaluateLifestyleAchievements(db);
  await claimLifestyleAchievementStars(db, 'first_journal');

  await saveHomeLayout(db, {
    sectionOrder: ['missions', 'chronos', 'habits', 'routines', 'points_today', 'quick_actions', 'priorities'],
    hiddenSections: ['tools', 'what_now'],
    shortcutIds: ['objectives', 'journal', 'stats'],
    detailLevel: 'compact',
  });
  await evaluateLifestyleAchievements(db);

  const pointsTotal = await sumLifestylePoints(db);
  const goalCount = Number(
    (await db.getFirstAsync<{ c: number }>(`SELECT COUNT(*) AS c FROM goal_definitions`))?.c ?? 0,
  );
  const achievementUnlocks = Number(
    (await db.getFirstAsync<{ c: number }>(`SELECT COUNT(*) AS c FROM lifestyle_achievement_unlocks`))?.c ?? 0,
  );

  return {
    pointsTotal,
    goalCount,
    journalEntries,
    routineCompletedRuns,
    achievementUnlocks,
    categoriesWithGoals: picker.length,
    personalQuestRunning: true,
    homeLayoutCustom: true,
  };
}

export function assertFixtureNonEmpty(stats: LifestyleRedemptionFixtureStats): void {
  if (stats.pointsTotal <= 0) throw new Error('lecture vide: pointsTotal');
  if (stats.goalCount < 7) throw new Error('lecture vide: goalCount');
  if (stats.journalEntries < 10) throw new Error('lecture vide: journalEntries');
  if (stats.routineCompletedRuns < 3) throw new Error('lecture vide: routineCompletedRuns');
  if (stats.achievementUnlocks < 1) throw new Error('lecture vide: achievementUnlocks');
}