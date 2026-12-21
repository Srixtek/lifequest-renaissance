import fs from 'fs';
import path from 'path';
import { openNodeSqliteDb, nodeSqliteAvailable } from './helpers/nodeSqliteDb';
import { lifestyleInternalQaVersionCodeMax } from './helpers/internalQaWorkflowVersion';
import { listCampPersonalChronos } from '../domain/services/campPersonalChronoService';
import * as profileRepo from '../data/db/repositories/profileRepo';
import {
  activatePersonalQuest,
  createPersonalQuest,
  startPersonalQuestTimer,
} from '../domain/services/personalQuestService';
import {
  completeRoutineStep,
  createRoutine,
  getOrStartRun,
  weekdayMaskForDays,
} from '../domain/services/lifestyleRoutineService';
import * as routinesRepo from '../data/db/repositories/lifestyleRoutinesRepo';
import {
  buildProgressionFingerprint,
  progressionFingerprintsEqual,
} from '../domain/services/progressionSnapshotService';
import { LATEST_SCHEMA_VERSION } from '../data/db/client';
import {
  assertFixtureNonEmpty,
  seedLifestyleRedemptionFixture,
} from './helpers/lifestyleRedemptionFixture';

const run = process.env.JEST_LIFESTYLE_PRODUCT === '1';
const describeIf = run && nodeSqliteAvailable() ? describe : describe.skip;

describeIf('LIFESTYLE 05 M7 — final stabilisation', () => {
  test('schéma — pas de régression version migrations', () => {
    expect(LATEST_SCHEMA_VERSION).toBeGreaterThanOrEqual(42);
  });

  test('chronos perso — projection accueil quand timer actif', async () => {
    const t = await openNodeSqliteDb();
    try {
      await profileRepo.upsertProfile(t.db, {
        id: 'm7',
        pseudo: 'QA',
        classId: 'rodeur',
        tone: 'fantasy',
        dayStartHour: 4,
        timezone: 'Europe/Paris',
        createdAt: '2026-01-01T00:00:00.000Z',
        onboardingDone: true,
      });
      const c = await createPersonalQuest(t.db, {
        kind: 'once',
        title: 'Méditation',
        validationKind: 'persistent_timer',
        difficulty: 'facile',
        timerTargetSec: 120,
      });
      if (!c.ok) throw new Error('create');
      const a = await activatePersonalQuest(t.db, c.id, {
        now: new Date('2026-10-01T10:00:00.000Z'),
      });
      if (!a.ok) throw new Error('activate');
      await startPersonalQuestTimer(t.db, a.instanceId, { now: new Date('2026-10-01T10:01:00.000Z') });
      const rows = await listCampPersonalChronos(t.db);
      expect(rows.some((r) => r.instanceId === a.instanceId && r.status === 'running')).toBe(true);
    } finally {
      t.close();
    }
  });

  test('routine — double validation idempotente', async () => {
    const t = await openNodeSqliteDb();
    try {
      const id = await createRoutine(t.db, {
        name: 'Idem',
        icon: '✓',
        color: '#000',
        weekdaysMask: weekdayMaskForDays([0, 1, 2, 3, 4, 5, 6]),
        steps: [{ stepType: 'confirm', title: 'A' }],
      });
      const step = (await routinesRepo.listSteps(t.db, id))[0]!;
      const run = await getOrStartRun(t.db, id, '2026-10-02');
      const first = await completeRoutineStep(t.db, run.id, step.id, {
        localDate: '2026-10-02',
        step,
        skipProof: true,
      });
      const second = await completeRoutineStep(t.db, run.id, step.id, {
        localDate: '2026-10-02',
        step,
        skipProof: true,
      });
      expect(first.ok).toBe(true);
      expect(second.ok).toBe(true);
    } finally {
      t.close();
    }
  });

  test('upgrade données — fixture non vide puis empreinte stable (pas double snapshot vide)', async () => {
    const t = await openNodeSqliteDb();
    try {
      const stats = await seedLifestyleRedemptionFixture(t.db);
      assertFixtureNonEmpty(stats);
      const before = await buildProgressionFingerprint(t.db);
      expect(before.goalCount).toBeGreaterThan(0);
      expect(before.pseudo).toBe('Fixture90j');
      const after = await buildProgressionFingerprint(t.db);
      expect(progressionFingerprintsEqual(before, after)).toBe(true);
    } finally {
      t.close();
    }
  });

  test('CampChronoSummaries — import service chronos perso', () => {
    const src = fs.readFileSync(
      path.join(__dirname, '../design-system/CampChronoSummaries.tsx'),
      'utf8',
    );
    expect(src).toMatch(/listCampPersonalChronos/);
    expect(src).toMatch(/startPersonalQuestTimer/);
  });

  test('CI M7 — versionCode ≥ 1123 et final-qa', () => {
    const wf = fs.readFileSync(
      path.join(__dirname, '../../.github/workflows/android-internal-qa.yml'),
      'utf8',
    );
    expect(lifestyleInternalQaVersionCodeMax()).toBeGreaterThanOrEqual(1123);
    expect(wf).toMatch(/masterpiece-final-qa/);
    expect(wf).toMatch(/INTERNAL_PRIOR_APK_URL/);
  });

  test('smoke — section upgrade install-over', () => {
    const sh = fs.readFileSync(path.join(__dirname, '../../scripts/android-internal-smoke.sh'), 'utf8');
    expect(sh).toMatch(/UPGRADE TEST/);
    expect(sh).toMatch(/ANDROID_INTERNAL_PRIOR_APK/);
  });
});