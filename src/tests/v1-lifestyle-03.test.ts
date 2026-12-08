import { openNodeSqliteDb, nodeSqliteAvailable } from './helpers/nodeSqliteDb';
import { PROGRESSION_DIGEST_TABLES } from '../domain/services/backupManifest';
import { creditRealActionBase } from '../domain/services/realActionRewardService';
import { voluntaryLifestyleDataReset, LIFESTYLE_RESET_CONFIRM_PHRASE } from '../domain/services/lifestyleDataResetService';
import { evaluateLifestyleAchievements } from '../domain/services/lifestyleAchievementService';
import { LIFESTYLE_ACHIEVEMENTS } from '../data/content/lifestyleAchievementsCatalog';
import { reconcileProgressionOnStartup } from '../domain/services/progressionIntegrityService';
import { addJournalEntry } from '../domain/services/toolsService';
import * as profileRepo from '../data/db/repositories/profileRepo';
import { wasVoluntaryReset } from '../domain/services/lifestyleDataResetService';

const runLifestyle03 = process.env.JEST_LIFESTYLE_PRODUCT === '1';
const describeIf = runLifestyle03 && nodeSqliteAvailable() ? describe : describe.skip;

describeIf('LIFESTYLE 03 — intégrité & fondations', () => {
  const prevLifestyle = process.env.EXPO_PUBLIC_LIFESTYLE_PRODUCT;

  beforeAll(() => {
    process.env.EXPO_PUBLIC_LIFESTYLE_PRODUCT = '1';
    jest.resetModules();
  });

  afterAll(() => {
    process.env.EXPO_PUBLIC_LIFESTYLE_PRODUCT = prevLifestyle ?? '0';
  });

  test('migration 39 & empreinte progression inclut ledger + succès', async () => {
    expect(PROGRESSION_DIGEST_TABLES).toContain('lifestyle_points_ledger');
    expect(PROGRESSION_DIGEST_TABLES).toContain('lifestyle_achievement_unlocks');
    const t = await openNodeSqliteDb();
    try {
      const ver = await t.db.getFirstAsync<{ version: number }>(`SELECT MAX(version) AS version FROM schema_migrations`);
      expect(Number(ver?.version ?? 0)).toBeGreaterThanOrEqual(39);
      await t.db.getFirstAsync(`SELECT 1 FROM lifestyle_achievement_unlocks LIMIT 1`);
    } finally {
      t.close();
    }
  });

  test('catalogue succès sans points (≥40)', () => {
    expect(LIFESTYLE_ACHIEVEMENTS.length).toBeGreaterThanOrEqual(40);
  });

  test('réconciliation RPG ignorée en mode Lifestyle', async () => {
    const t = await openNodeSqliteDb();
    try {
      const r = await reconcileProgressionOnStartup(t.db);
      expect(r.xpSynced).toBe(false);
      expect(r.shardsSynced).toBe(false);
    } finally {
      t.close();
    }
  });

  test('reset volontaire efface le profil et pose le flag', async () => {
    const t = await openNodeSqliteDb();
    try {
      await profileRepo.upsertProfile(t.db, {
        id: 'p_reset',
        pseudo: 'Test',
        classId: 'rodeur',
        tone: 'sobre',
        dayStartHour: 4,
        timezone: 'UTC',
        createdAt: '2026-01-01T00:00:00.000Z',
        onboardingDone: true,
      });
      await voluntaryLifestyleDataReset(t.db, LIFESTYLE_RESET_CONFIRM_PHRASE);
      expect(await wasVoluntaryReset(t.db)).toBe(true);
      expect(await profileRepo.getProfile(t.db)).toBeNull();
    } finally {
      t.close();
    }
  });

  test('journal débloque succès first_journal', async () => {
    const t = await openNodeSqliteDb();
    try {
      await addJournalEntry(t.db, '2026-04-01', 'test', null);
      const unlocked = await evaluateLifestyleAchievements(t.db);
      expect(unlocked).toContain('first_journal');
    } finally {
      t.close();
    }
  });

  test('sport crédit — pas double bonus même preuve (reprise v1-lifestyle-02)', async () => {
    const t = await openNodeSqliteDb();
    try {
      const now = new Date('2026-03-15T10:00:00.000Z');
      await t.db.withExclusiveTransactionAsync(async (tx) => {
        await creditRealActionBase(
          tx,
          {
            evidenceKey: 'sport:l03:1',
            evidenceGroup: 'sport:l03:1',
            source: 'sport',
            actionKind: 'sport_achieved',
            occurredAt: now.toISOString(),
          },
          now,
        );
        await creditRealActionBase(
          tx,
          {
            evidenceKey: 'sport:l03:1',
            evidenceGroup: 'sport:l03:1',
            source: 'sport',
            actionKind: 'sport_achieved',
            occurredAt: now.toISOString(),
          },
          now,
        );
      });
      const row = await t.db.getFirstAsync<{ c: number }>(
        `SELECT COUNT(*) AS c FROM lifestyle_points_ledger WHERE evidence_key = ? AND amount > 0`,
        'sport:l03:1',
      );
      expect(Number(row?.c ?? 0)).toBe(1);
    } finally {
      t.close();
    }
  });
});