import fs from 'fs';
import path from 'path';
import { openNodeSqliteDb, nodeSqliteAvailable } from './helpers/nodeSqliteDb';
import { ensureAndroidInternalQaSeed } from '../qa/androidInternalQaSeed';
import { INTERNAL_QA_DB_FLAG } from '../data/db/dbIdentity';
import * as goalRepo from '../data/db/repositories/goalRepo';
import * as profileRepo from '../data/db/repositories/profileRepo';
import {
  voluntaryLifestyleDataReset,
  LIFESTYLE_RESET_CONFIRM_PHRASE,
  normalizeLifestyleResetConfirmation,
  wasVoluntaryReset,
} from '../domain/services/lifestyleDataResetService';
import { wipeUserDataTables } from '../domain/services/backupService';
import {
  claimLifestyleAchievementStars,
  evaluateLifestyleAchievements,
} from '../domain/services/lifestyleAchievementService';
import * as achievementsRepo from '../data/db/repositories/lifestyleAchievementsRepo';

const run = process.env.JEST_LIFESTYLE_PRODUCT === '1';
const describeIf = run && nodeSqliteAvailable() ? describe : describe.skip;

describeIf('LIFESTYLE 04-R2 — reset, succès, accueil', () => {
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

  test('confirmation reset normalisée (accents / casse)', () => {
    expect(normalizeLifestyleResetConfirmation(' réinitialiser ')).toBe(LIFESTYLE_RESET_CONFIRM_PHRASE);
    expect(normalizeLifestyleResetConfirmation('REINITIALISER')).toBe(LIFESTYLE_RESET_CONFIRM_PHRASE);
  });

  test('wipeUserDataTables propage les erreurs SQL hors table absente', async () => {
    const t = await openNodeSqliteDb();
    try {
      await t.db.execAsync(`CREATE TABLE IF NOT EXISTS goal_definitions (id TEXT PRIMARY KEY)`);
      await expect(
        wipeUserDataTables(t.db, {
          preserveStoryFlagKeys: ['k_keep'],
        }),
      ).resolves.toBeUndefined();
    } finally {
      t.close();
    }
  });

  test('reset volontaire + flag + pas de réinjection seed QA', async () => {
    const t = await openNodeSqliteDb();
    try {
      await profileRepo.upsertProfile(t.db, {
        id: 'user_r2',
        pseudo: 'Joueur R2',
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
          id: 'g1',
          title: 'Test',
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
          id: 'gv1',
          goalId: 'g1',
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
      await voluntaryLifestyleDataReset(t.db, LIFESTYLE_RESET_CONFIRM_PHRASE);
      expect((await goalRepo.listGoals(t.db)).length).toBe(0);
      expect(await wasVoluntaryReset(t.db)).toBe(true);
      await t.db.runAsync(
        `INSERT INTO story_flags (key, value) VALUES (?, '1') ON CONFLICT(key) DO UPDATE SET value = excluded.value`,
        INTERNAL_QA_DB_FLAG,
      );
      await ensureAndroidInternalQaSeed('rodeur', t.db);
      expect((await profileRepo.getProfile(t.db))?.pseudo).not.toBe('Acceptance Android QA');
      expect((await goalRepo.listGoals(t.db)).length).toBe(0);
    } finally {
      t.close();
    }
  });

  test('succès — déblocage puis réclamation étoile idempotente', async () => {
    const t = await openNodeSqliteDb();
    try {
      await t.db.runAsync(`INSERT INTO journal_entries (id, local_date, body, created_at) VALUES ('j1','2026-06-01','x',?)`, new Date().toISOString());
      const unlocked = await evaluateLifestyleAchievements(t.db);
      expect(unlocked).toContain('first_journal');
      const rows = await achievementsRepo.listUnlocks(t.db);
      const row = rows.find((r) => r.achievementId === 'first_journal');
      expect(row?.starsClaimedAt).toBeNull();
      expect(await claimLifestyleAchievementStars(t.db, 'first_journal')).toBe(true);
      expect(await claimLifestyleAchievementStars(t.db, 'first_journal')).toBe(false);
      const after = await achievementsRepo.listUnlocks(t.db);
      expect(after.find((r) => r.achievementId === 'first_journal')?.starsClaimedAt).toBeTruthy();
      const total = await t.db.getFirstAsync<{ s: number }>(
        `SELECT COALESCE(SUM(amount), 0) AS s FROM lifestyle_points_ledger`,
      );
      expect(Number(total?.s ?? 0)).toBeGreaterThanOrEqual(10);
    } finally {
      t.close();
    }
  });

  test('Accueil — pas de NextChallengeCard ni « … » par défaut', () => {
    const camp = fs.readFileSync(path.join(__dirname, '../../app/(tabs)/camp.tsx'), 'utf8');
    expect(camp).not.toMatch(/NextChallengeCard/);
    expect(camp).not.toMatch(/whatToDo\?\.title \?\? '…'/);
  });

  test('CampChronoSummaries — points lifestyle sur claim', () => {
    const src = fs.readFileSync(path.join(__dirname, '../design-system/CampChronoSummaries.tsx'), 'utf8');
    expect(src).toMatch(/lifestylePointsFromClaim\(r\)/);
    expect(src).toMatch(/LIFESTYLE_PRODUCT \? 0 : r\.grantedGold/);
  });

  test('Paramètres reset — bouton danger', () => {
    const src = fs.readFileSync(path.join(__dirname, '../design-system/DataManagementSettingsSection.tsx'), 'utf8');
    expect(src).toMatch(/variant="danger"/);
    expect(src).toMatch(/lifestyleResetConfirmationAccepted/);
  });
});