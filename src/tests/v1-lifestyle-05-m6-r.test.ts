import fs from 'fs';
import path from 'path';
import { openNodeSqliteDb, nodeSqliteAvailable } from './helpers/nodeSqliteDb';
import { lifestyleInternalQaVersionCodeMax } from './helpers/internalQaWorkflowVersion';
import * as goalRepo from '../data/db/repositories/goalRepo';
import { createCustomGoal } from '../domain/services/goalCreationService';
import {
  archiveCustomGoal,
  pauseCustomGoal,
  updateCustomGoalDefinition,
} from '../domain/services/customGoalManagementService';
import { parseCustomGoalNotes } from '../domain/services/customGoalSchedule';
import { confirmGoalDay } from '../domain/services/trackingService';
import {
  applyRoutineAutoProofs,
  createRoutine,
  updateRoutine,
  weekdayMaskForDays,
} from '../domain/services/lifestyleRoutineService';
import * as routinesRepo from '../data/db/repositories/lifestyleRoutinesRepo';
import { createPersonalQuest, activatePersonalQuest, confirmPersonalQuestManual } from '../domain/services/personalQuestService';
import { claimRenewableQuest } from '../domain/services/renewableQuestService';
import { exportBackupPayload } from '../domain/services/backupService';
import * as profileRepo from '../data/db/repositories/profileRepo';
import { __setPolicyActivatedAtForTests } from '../domain/services/realActionPolicyActivation';

const run = process.env.JEST_LIFESTYLE_PRODUCT === '1';
const describeIf = run && nodeSqliteAvailable() ? describe : describe.skip;
const TZ = 'Europe/Paris';
const POLICY_AT = '2026-01-01T00:00:00.000Z';

describeIf('LIFESTYLE 05 M6-R — habitudes, objectifs, routines', () => {
  const prev = process.env.EXPO_PUBLIC_LIFESTYLE_PRODUCT;

  beforeAll(() => {
    process.env.EXPO_PUBLIC_LIFESTYLE_PRODUCT = '1';
    jest.resetModules();
    __setPolicyActivatedAtForTests(POLICY_AT);
  });

  afterAll(() => {
    process.env.EXPO_PUBLIC_LIFESTYLE_PRODUCT = prev ?? '0';
    __setPolicyActivatedAtForTests('2099-01-01T00:00:00.000Z');
  });

  test('habitude hebdo — planification non quotidienne', async () => {
    const t = await openNodeSqliteDb();
    try {
      const r = await createCustomGoal(t.db, {
        title: 'Appels perso',
        kind: 'habit',
        unit: null,
        targetRaw: '',
        tier: 'normal',
        categoryId: 'proches',
        frequency: 'weekly',
        weeklyTargetCount: 3,
      });
      expect(r.ok).toBe(true);
      if (!r.ok) throw new Error(r.error);
      const ver = await goalRepo.getCurrentVersion(t.db, r.goalId);
      expect(ver).toMatchObject({ scheduleKind: 'weekly', weeklyTargetCount: 3 });
    } finally {
      t.close();
    }
  });

  test('métadonnées icône / couleur dans notes version', async () => {
    const meta = parseCustomGoalNotes('@custom-meta:{"icon":"🌙","accentColor":"#123"}');
    expect(meta.meta.icon).toBe('🌙');
    expect(meta.meta.accentColor).toBe('#123');
  });

  test('édition habitude — passage hebdo via service', async () => {
    const t = await openNodeSqliteDb();
    try {
      const r = await createCustomGoal(t.db, {
        title: 'Marche',
        kind: 'habit',
        unit: null,
        targetRaw: '',
        tier: 'normal',
        categoryId: 'sport',
        frequency: 'daily',
        startLocal: '2026-07-01',
      });
      if (!r.ok) throw new Error('create');
      const up = await updateCustomGoalDefinition(t.db, r.goalId, '2026-07-01', {
        frequency: 'weekly',
        weeklyTargetCount: 4,
      });
      expect(up.ok).toBe(true);
      const ver = await goalRepo.getCurrentVersion(t.db, r.goalId);
      expect(ver?.scheduleKind).toBe('weekly');
      expect(ver?.weeklyTargetCount).toBe(4);
    } finally {
      t.close();
    }
  });

  test('pause / archive habitude perso — historique intact', async () => {
    const t = await openNodeSqliteDb();
    try {
      const r = await createCustomGoal(t.db, {
        title: 'Lecture',
        kind: 'duration',
        unit: 'min',
        targetRaw: '15',
        tier: 'normal',
        categoryId: 'divers',
      });
      if (!r.ok) throw new Error('create');
      await confirmGoalDay(t.db, r.goalId, '2026-06-01', 'success', 20);
      await pauseCustomGoal(t.db, r.goalId, true);
      const paused = (await goalRepo.listGoals(t.db)).find((g) => g.id === r.goalId);
      expect(paused?.status).toBe('paused');
      await pauseCustomGoal(t.db, r.goalId, false);
      await archiveCustomGoal(t.db, r.goalId);
      const tr = await goalRepo.getTracking(t.db, r.goalId, '2026-06-01');
      expect(tr?.value).toBe(20);
    } finally {
      t.close();
    }
  });

  test('routine multi-étapes — réorganisation conserve les identifiants', async () => {
    const t = await openNodeSqliteDb();
    try {
      const id = await createRoutine(t.db, {
        name: 'Matin',
        icon: '☀️',
        color: '#6B8F71',
        weekdaysMask: weekdayMaskForDays([0, 1, 2, 3, 4, 5, 6]),
        steps: [
          { stepType: 'confirm', title: 'A' },
          { stepType: 'confirm', title: 'B' },
        ],
      });
      const before = await routinesRepo.listSteps(t.db, id);
      expect(before).toHaveLength(2);
      await updateRoutine(t.db, id, {
        name: 'Matin',
        icon: '☀️',
        color: '#6B8F71',
        weekdaysMask: weekdayMaskForDays([0, 1, 2, 3, 4, 5, 6]),
        steps: [
          { id: before[1]!.id, stepType: 'confirm', title: 'B' },
          { id: before[0]!.id, stepType: 'confirm', title: 'A' },
        ],
      });
      const after = await routinesRepo.listSteps(t.db, id);
      expect(after.map((s) => s.id)).toEqual([before[1]!.id, before[0]!.id]);
      expect(after.map((s) => s.title)).toEqual(['B', 'A']);
    } finally {
      t.close();
    }
  });

  test('auto-preuve routine quand habitude liée déjà validée', async () => {
    const t = await openNodeSqliteDb();
    try {
      const g = await createCustomGoal(t.db, {
        title: 'Stretch',
        kind: 'habit',
        unit: null,
        targetRaw: '',
        tier: 'normal',
        categoryId: 'sport',
        frequency: 'daily',
      });
      if (!g.ok) throw new Error('g');
      await confirmGoalDay(t.db, g.goalId, '2026-06-03', 'success');
      const routineId = await createRoutine(t.db, {
        name: 'Sport',
        icon: '🏃',
        color: '#4DAF6A',
        weekdaysMask: weekdayMaskForDays([0, 1, 2, 3, 4, 5, 6]),
        steps: [{ stepType: 'habit_link', title: 'Stretch', payload: { goalId: g.goalId } }],
      });
      const wd = new Date('2026-06-03T12:00:00').getDay();
      const weekdayIndex = wd === 0 ? 6 : wd - 1;
      await applyRoutineAutoProofs(t.db, '2026-06-03', weekdayIndex);
      const run = await routinesRepo.getRunForDate(t.db, routineId, '2026-06-03');
      expect(run?.status).toBe('completed');
    } finally {
      t.close();
    }
  });

  test('objectif personnel ponctuel — pas de double claim même jour', async () => {
    const t = await openNodeSqliteDb();
    try {
      await profileRepo.upsertProfile(t.db, {
        id: 'm6r',
        pseudo: 'T',
        classId: 'rodeur',
        tone: 'fantasy',
        dayStartHour: 4,
        timezone: TZ,
        createdAt: POLICY_AT,
        onboardingDone: true,
      });
      const opts = { timeZone: TZ, dayStartHour: 4, now: new Date('2026-09-01T10:00:00.000Z') };
      const c = await createPersonalQuest(t.db, {
        kind: 'once',
        title: 'Ranger',
        validationKind: 'manual_confirm',
        difficulty: 'facile',
      });
      if (!c.ok) throw new Error('c');
      const a = await activatePersonalQuest(t.db, c.id, opts);
      if (!a.ok) throw new Error('a');
      await confirmPersonalQuestManual(t.db, a.instanceId, opts);
      const claim = await claimRenewableQuest(t.db, a.instanceId, opts.now);
      expect(claim.ok).toBe(true);
      const again = await activatePersonalQuest(t.db, c.id, opts);
      expect(again.ok).toBe(false);
    } finally {
      t.close();
    }
  });

  test('backup contient habitude personnalisée', async () => {
    const t = await openNodeSqliteDb();
    try {
      const r = await createCustomGoal(t.db, {
        title: 'Backup test',
        kind: 'limit',
        unit: 'fois',
        targetRaw: '2',
        tier: 'normal',
        categoryId: 'divers',
      });
      if (!r.ok) throw new Error('r');
      const payload = await exportBackupPayload(t.db);
      const json = JSON.stringify(payload);
      expect(json).toContain('Backup test');
      expect(json).toContain(r.goalId);
    } finally {
      t.close();
    }
  });

  test('UI — création habitude sur onglet Habitudes', () => {
    const goals = fs.readFileSync(path.join(__dirname, '../../app/(tabs)/goals.tsx'), 'utf8');
    expect(goals).toMatch(/CustomHabitForm/);
    expect(goals).toMatch(/Habitude personnalisée/);
  });

  test('CI M6-R — versionCode toujours ≥ 1122 (héritage)', () => {
    const wf = fs.readFileSync(
      path.join(__dirname, '../../.github/workflows/android-internal-qa.yml'),
      'utf8',
    );
    expect(lifestyleInternalQaVersionCodeMax()).toBeGreaterThanOrEqual(1122);
  });
});