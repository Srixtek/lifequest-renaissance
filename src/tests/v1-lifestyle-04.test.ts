import { openNodeSqliteDb, nodeSqliteAvailable } from './helpers/nodeSqliteDb';
import { LIFESTYLE_ACHIEVEMENTS } from '../data/content/lifestyleAchievementsCatalog';
import {
  evaluateLifestyleAchievements,
  getAchievementProgress,
  LIFESTYLE_ACHIEVEMENT_RULE_FIXES_V4,
} from '../domain/services/lifestyleAchievementService';
import { createRoutine, weekdayMaskForDays } from '../domain/services/lifestyleRoutineService';
import { loadHomeLayout, saveHomeLayout, DEFAULT_HOME_LAYOUT } from '../domain/services/lifestyleHomeLayoutService';
import { exportBackupPayload } from '../domain/services/backupService';

const run = process.env.JEST_LIFESTYLE_PRODUCT === '1';
const describeIf = run && nodeSqliteAvailable() ? describe : describe.skip;

describeIf('LIFESTYLE 04 — succès, routines, backup', () => {
  const prev = process.env.EXPO_PUBLIC_LIFESTYLE_PRODUCT;

  beforeAll(() => {
    process.env.EXPO_PUBLIC_LIFESTYLE_PRODUCT = '1';
    jest.resetModules();
  });

  afterAll(() => {
    process.env.EXPO_PUBLIC_LIFESTYLE_PRODUCT = prev ?? '0';
  });

  test('migration 40 & catalogue enrichi (≥60 succès)', async () => {
    expect(LIFESTYLE_ACHIEVEMENTS.length).toBeGreaterThanOrEqual(60);
    const t = await openNodeSqliteDb();
    try {
      const ver = await t.db.getFirstAsync<{ version: number }>(`SELECT MAX(version) AS version FROM schema_migrations`);
      expect(Number(ver?.version ?? 0)).toBeGreaterThanOrEqual(40);
      await t.db.getFirstAsync(`SELECT 1 FROM lifestyle_routines LIMIT 1`);
    } finally {
      t.close();
    }
  });

  test('sport_distance utilise la distance cumulée (km)', async () => {
    const t = await openNodeSqliteDb();
    try {
      await t.db.runAsync(
        `INSERT OR IGNORE INTO sport_activities (id, label, kind, sort_order) VALUES ('run', 'Course', 'distance_time', 1)`,
      );
      await t.db.runAsync(
        `INSERT INTO sport_sessions (id, activity_id, performed_at, local_date, distance_m, outcome, status, created_at, updated_at)
         VALUES ('sd1', 'run', '2026-05-01T10:00:00.000Z', '2026-05-01', 500, 'free', 'active', 'x', 'x')`,
      );
      const def = LIFESTYLE_ACHIEVEMENTS.find((a) => a.id === 'sport_distance')!;
      const p = await getAchievementProgress(t.db, def);
      expect(p.satisfied).toBe(false);
      await t.db.runAsync(
        `INSERT INTO sport_sessions (id, activity_id, performed_at, local_date, distance_m, outcome, status, created_at, updated_at)
         VALUES ('sd2', 'run', '2026-05-02T10:00:00.000Z', '2026-05-02', 600, 'free', 'active', 'x', 'x')`,
      );
      const p2 = await getAchievementProgress(t.db, def);
      expect(p2.satisfied).toBe(true);
    } finally {
      t.close();
    }
  });

  test('proches_calls ignore les appels annulés', async () => {
    const t = await openNodeSqliteDb();
    try {
      await t.db.runAsync(
        `INSERT INTO proches_contacts (id, name, status, created_at, updated_at) VALUES ('c1', 'A', 'active', 'x', 'x')`,
      );
      await t.db.runAsync(
        `INSERT INTO proches_calls (id, contact_id, called_at, local_date, status, created_at, updated_at)
         VALUES ('call1', 'c1', '2026-05-01T10:00:00.000Z', '2026-05-01', 'cancelled', 'x', 'x')`,
      );
      const def = LIFESTYLE_ACHIEVEMENTS.find((a) => a.id === 'first_proches')!;
      const p = await getAchievementProgress(t.db, def);
      expect(p.satisfied).toBe(false);
    } finally {
      t.close();
    }
  });

  test('routine créée + succès routine_first', async () => {
    const t = await openNodeSqliteDb();
    try {
      await createRoutine(t.db, {
        name: 'Matin test',
        icon: '☀️',
        color: '#000',
        weekdaysMask: weekdayMaskForDays([0, 1, 2, 3, 4, 5, 6]),
        steps: [{ stepType: 'confirm', title: 'Eau' }],
      });
      await evaluateLifestyleAchievements(t.db);
      const row = await t.db.getFirstAsync<{ c: number }>(
        `SELECT COUNT(*) AS c FROM lifestyle_achievement_unlocks WHERE achievement_id = ?`,
        'routine_first',
      );
      expect(Number(row?.c ?? 0)).toBe(1);
    } finally {
      t.close();
    }
  });

  test('layout accueil persiste', async () => {
    const t = await openNodeSqliteDb();
    try {
      const next = {
        ...DEFAULT_HOME_LAYOUT,
        hiddenSections: [...DEFAULT_HOME_LAYOUT.hiddenSections, 'tools' as const],
      };
      await saveHomeLayout(t.db, next);
      const loaded = await loadHomeLayout(t.db);
      expect(loaded.hiddenSections).toContain('tools');
    } finally {
      t.close();
    }
  });

  test('export exige tables lifestyle ≥38', async () => {
    const t = await openNodeSqliteDb();
    try {
      const { data } = await exportBackupPayload(t.db);
      expect(data.lifestyle_points_ledger).toBeDefined();
      expect(data.lifestyle_achievement_unlocks).toBeDefined();
      expect(data.lifestyle_routines).toBeDefined();
    } finally {
      t.close();
    }
  });

  test('fixes 0A documentés', () => {
    expect(LIFESTYLE_ACHIEVEMENT_RULE_FIXES_V4.length).toBeGreaterThan(0);
  });
});