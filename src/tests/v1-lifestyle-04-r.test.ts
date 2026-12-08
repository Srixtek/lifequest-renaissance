import fs from 'fs';
import path from 'path';
import { openNodeSqliteDb, nodeSqliteAvailable } from './helpers/nodeSqliteDb';
import { ensureAndroidInternalQaSeed } from '../qa/androidInternalQaSeed';
import { INTERNAL_QA_DB_FLAG } from '../data/db/dbIdentity';
import * as goalRepo from '../data/db/repositories/goalRepo';
import * as profileRepo from '../data/db/repositories/profileRepo';
import { voluntaryLifestyleDataReset, LIFESTYLE_RESET_CONFIRM_PHRASE } from '../domain/services/lifestyleDataResetService';
import { createRoutine, completeRoutineStep, getOrStartRun, weekdayMaskForDays } from '../domain/services/lifestyleRoutineService';
import { aggregateJournalDay, DEFAULT_JOURNAL_DAY_FILTERS } from '../domain/services/journalDayAggregateService';

const run = process.env.JEST_LIFESTYLE_PRODUCT === '1';
const describeIf = run && nodeSqliteAvailable() ? describe : describe.skip;

describeIf('LIFESTYLE 04-R — finalisation', () => {
  const prevQa = process.env.EXPO_PUBLIC_ANDROID_INTERNAL_QA;
  const prevLife = process.env.EXPO_PUBLIC_LIFESTYLE_PRODUCT;

  beforeAll(() => {
    process.env.EXPO_PUBLIC_LIFESTYLE_PRODUCT = '1';
    process.env.EXPO_PUBLIC_ANDROID_INTERNAL_QA = '1';
    jest.resetModules();
  });

  afterAll(() => {
    process.env.EXPO_PUBLIC_ANDROID_INTERNAL_QA = prevQa ?? '0';
    process.env.EXPO_PUBLIC_LIFESTYLE_PRODUCT = prevLife ?? '0';
  });

  test('CampChronoSummaries — actions directes accueil', () => {
    const src = fs.readFileSync(path.join(__dirname, '../design-system/CampChronoSummaries.tsx'), 'utf8');
    expect(src).toMatch(/Récupérer points/);
    expect(src).toMatch(/closeVapeMainVoluntary/);
    expect(src).not.toMatch(/Quêtes — chronos complets/);
  });

  test('reset volontaire utilise la connexion transactionnelle', () => {
    const src = fs.readFileSync(path.join(__dirname, '../domain/services/lifestyleDataResetService.ts'), 'utf8');
    expect(src).toMatch(/withExclusiveTransactionAsync\(async \(tx\)/);
    expect(src).toMatch(/runResetTransaction\(tx as Db\)/);
  });

  test('seed internal QA ne modifie pas un profil utilisateur existant', async () => {
    const t = await openNodeSqliteDb();
    try {
      await profileRepo.upsertProfile(t.db, {
        id: 'user_real',
        pseudo: 'Joueur Réel',
        classId: 'rodeur',
        tone: 'fantasy',
        dayStartHour: 4,
        timezone: 'Europe/Paris',
        createdAt: '2026-01-01T08:00:00.000Z',
        onboardingDone: true,
      });
      await goalRepo.insertGoal(
        t.db,
        {
          id: 'g_custom',
          title: 'Ma habitude',
          kind: 'habit',
          unit: null,
          weight: 1,
          status: 'active',
          templateId: null,
          sensitive: false,
          followWithoutXp: false,
          categoryId: 'divers',
          createdAt: '2026-01-01T08:00:00.000Z',
        },
        {
          id: 'gv_custom',
          goalId: 'g_custom',
          version: 1,
          tier: 'normal',
          targetValue: 1,
          scheduleKind: 'daily',
          weeklyTargetCount: null,
          notes: null,
          effectiveFrom: '2026-01-01',
          effectiveTo: null,
        },
      );
      await t.db.runAsync(
        `INSERT INTO story_flags (key, value) VALUES (?, '1') ON CONFLICT(key) DO UPDATE SET value = excluded.value`,
        INTERNAL_QA_DB_FLAG,
      );
      await ensureAndroidInternalQaSeed('rodeur', t.db);
      const profile = await profileRepo.getProfile(t.db);
      expect(profile?.pseudo).toBe('Joueur Réel');
      const goals = await goalRepo.listGoals(t.db);
      expect(goals.length).toBe(1);
      expect(goals[0]?.id).toBe('g_custom');
    } finally {
      t.close();
    }
  });

  test('routine étape confirm exige une preuve si habit_link sans suivi', async () => {
    const t = await openNodeSqliteDb();
    try {
      await createRoutine(t.db, {
        name: 'Preuve',
        icon: '🧪',
        color: '#000',
        weekdaysMask: weekdayMaskForDays([0, 1, 2, 3, 4, 5, 6]),
        steps: [{ stepType: 'habit_link', title: 'Lier', payload: { goalId: 'missing_goal' } }],
      });
      const routines = await t.db.getAllAsync<{ id: string }>(`SELECT id FROM lifestyle_routines`);
      const routineId = routines[0]!.id;
      const step = await t.db.getFirstAsync<{ id: string; step_type: string; title: string; payload_json: string }>(
        `SELECT id, step_type, title, payload_json FROM lifestyle_routine_steps WHERE routine_id = ?`,
        routineId,
      );
      const run = await getOrStartRun(t.db, routineId, '2026-06-01');
      const r = await completeRoutineStep(t.db, run.id, step!.id, {
        localDate: '2026-06-01',
        step: {
          id: step!.id,
          routineId,
          sortOrder: 0,
          stepType: 'habit_link',
          title: step!.title,
          payloadJson: step!.payload_json,
        },
      });
      expect(r.ok).toBe(false);
    } finally {
      t.close();
    }
  });

  test('journal agrège sans erreur', async () => {
    const t = await openNodeSqliteDb();
    try {
      const entries = await aggregateJournalDay(t.db, '2026-06-01', DEFAULT_JOURNAL_DAY_FILTERS);
      expect(Array.isArray(entries)).toBe(true);
    } finally {
      t.close();
    }
  });

  test('reset + flag busy', async () => {
    const t = await openNodeSqliteDb();
    try {
      await voluntaryLifestyleDataReset(t.db, LIFESTYLE_RESET_CONFIRM_PHRASE);
      const goals = await goalRepo.listGoals(t.db);
      expect(goals.length).toBe(0);
    } finally {
      t.close();
    }
  });
});