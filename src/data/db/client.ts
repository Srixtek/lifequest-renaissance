import * as SQLite from 'expo-sqlite';
import {
  activeDbFilenameForRuntime,
  INTERNAL_QA_DB_FILENAME,
  INTERNAL_QA_DB_FLAG,
  PERSONAL_DB_FILENAME,
  VISUAL_QA_DB_FILENAME,
  VISUAL_QA_DB_FLAG,
} from './dbIdentity';
import migration001 from './migrations/001_initial';
import migration002 from './migrations/002_content_seed';
import migration003 from './migrations/003_daily_rewards';
import migration004 from './migrations/004_challenge_sessions';
import migration005 from './migrations/005_quest_board';
import migration006 from './migrations/006_adaptive_challenges';
import migration007 from './migrations/007_vape_reliability';
import migration008 from './migrations/008_kingdom_bastion';
import migration009 from './migrations/009_combat_v2';
import migration010 from './migrations/010_renewable_quests';
import migration011 from './migrations/011_habit_categories';
import migration012 from './migrations/012_vape_tracker';
import migration013 from './migrations/013_alcohol_tracker';
import migration014 from './migrations/014_sport_tracker';
import migration015 from './migrations/015_proches_tracker';
import migration016 from './migrations/016_divers_activities';
import migration017 from './migrations/017_daily_quests';
import migration018 from './migrations/018_weekly_quests';
import migration019 from './migrations/019_campaign';
import migration020 from './migrations/020_sport_challenge_provenance';
import migration021 from './migrations/021_real_action_rewards';
import migration022 from './migrations/022_real_action_policy_activation';
import migration023, {
  challengeSessionsSupportsNoPorn,
  migration023ChallengeRebuildSql,
  migration023PornTablesSql,
} from './migrations/023_pornography_tracker';
import migration024 from './migrations/024_economy_compensation';
import migration025 from './migrations/025_policy_v2_activation';
import migration026, { migration026VoluntaryMainCloseSql } from './migrations/026_voluntary_main_close';
import migration027 from './migrations/027_alcohol_abstinence';
import migration028 from './migrations/028_weekly_bonus_shares';
import migration029 from './migrations/029_kingdom_buildings_catalog';
import migration030 from './migrations/030_forge_equipment';
import migration031 from './migrations/031_campaign_hundred';
import migration032 from './migrations/032_hero_equipment_slots';
import migration033 from './migrations/033_hero_awakening';
import migration034 from './migrations/034_eloria_art';
import migration035 from './migrations/035_divers_custom_label';
import migration036 from './migrations/036_porn_tier_policy';
import migration037 from './migrations/037_personal_quests';
import migration038 from './migrations/038_lifestyle_points_ledger';
import migration039 from './migrations/039_lifestyle_achievements';
import migration040 from './migrations/040_lifestyle_routines';
import migration041 from './migrations/041_lifestyle_achievement_stars';
import migration042 from './migrations/042_lifestyle_achievement_star_ledger';

export type Db = SQLite.SQLiteDatabase;

export const LATEST_SCHEMA_VERSION = 42;

const MIGRATIONS: Array<{ version: number; sql: string }> = [
  { version: 1, sql: migration001 },
  { version: 2, sql: migration002 },
  { version: 3, sql: migration003 },
  { version: 4, sql: migration004 },
  { version: 5, sql: migration005 },
  { version: 6, sql: migration006 },
  { version: 7, sql: migration007 },
  { version: 8, sql: migration008 },
  { version: 9, sql: migration009 },
  { version: 10, sql: migration010 },
  { version: 11, sql: migration011 },
  { version: 12, sql: migration012 },
  { version: 13, sql: migration013 },
  { version: 14, sql: migration014 },
  { version: 15, sql: migration015 },
  { version: 16, sql: migration016 },
  { version: 17, sql: migration017 },
  { version: 18, sql: migration018 },
  { version: 19, sql: migration019 },
  { version: 20, sql: migration020 },
  { version: 21, sql: migration021 },
  { version: 22, sql: migration022 },
  { version: 23, sql: migration023 },
  { version: 24, sql: migration024 },
  { version: 25, sql: migration025 },
  { version: 26, sql: migration026 },
  { version: 27, sql: migration027 },
  { version: 28, sql: migration028 },
  { version: 29, sql: migration029 },
  { version: 30, sql: migration030 },
  { version: 31, sql: migration031 },
  { version: 32, sql: migration032 },
  { version: 33, sql: migration033 },
  { version: 34, sql: migration034 },
  { version: 35, sql: migration035 },
  { version: 36, sql: migration036 },
  { version: 37, sql: migration037 },
  { version: 38, sql: migration038 },
  { version: 39, sql: migration039 },
  { version: 40, sql: migration040 },
  { version: 41, sql: migration041 },
  { version: 42, sql: migration042 },
];

let dbPromises: Partial<Record<string, Promise<Db>>> = {};

/** Injection de test (fichier SQLite nommé). */
let injectedDbFilename: string | null = null;

export function setDbFilenameForTests(filename: string | null): void {
  injectedDbFilename = filename;
  dbPromises = {};
}

export function resetDbForTests(): void {
  dbPromises = {};
  injectedDbFilename = null;
}

export async function isVisualQaDatabase(db: Db): Promise<boolean> {
  const row = await db.getFirstAsync<{ value: string }>(`SELECT value FROM story_flags WHERE key = ?`, VISUAL_QA_DB_FLAG);
  return row?.value === '1';
}

export async function isInternalQaDatabase(db: Db): Promise<boolean> {
  const row = await db.getFirstAsync<{ value: string }>(`SELECT value FROM story_flags WHERE key = ?`, INTERNAL_QA_DB_FLAG);
  return row?.value === '1';
}

async function markQaDatabaseFlags(db: Db, opts: { visual: boolean; internal: boolean }): Promise<void> {
  if (opts.visual) {
    await db.runAsync(
      `INSERT INTO story_flags (key, value) VALUES (?, '1')
       ON CONFLICT(key) DO UPDATE SET value = excluded.value`,
      VISUAL_QA_DB_FLAG,
    );
  }
  if (opts.internal) {
    await db.runAsync(
      `INSERT INTO story_flags (key, value) VALUES (?, '1')
       ON CONFLICT(key) DO UPDATE SET value = excluded.value`,
      INTERNAL_QA_DB_FLAG,
    );
  }
}

async function openMigratedDb(filename: string, opts: { visual: boolean; internal: boolean }): Promise<Db> {
  const db = await SQLite.openDatabaseAsync(filename);
  await db.execAsync('PRAGMA foreign_keys = ON;');
  await migrate(db);
  if (opts.visual || opts.internal) {
    await markQaDatabaseFlags(db, opts);
  }
  return db;
}

export async function getDb(): Promise<Db> {
  const filename = injectedDbFilename ?? activeDbFilenameForRuntime();
  if (!dbPromises[filename]) {
    dbPromises[filename] = openMigratedDb(filename, {
      visual: filename === VISUAL_QA_DB_FILENAME,
      internal: filename === INTERNAL_QA_DB_FILENAME,
    });
  }
  return dbPromises[filename]!;
}

/** Base personnelle — jamais le fichier isolé des captures QA. */
export async function getPersonalDb(): Promise<Db> {
  if (!dbPromises[PERSONAL_DB_FILENAME]) {
    dbPromises[PERSONAL_DB_FILENAME] = openMigratedDb(PERSONAL_DB_FILENAME, { visual: false, internal: false });
  }
  return dbPromises[PERSONAL_DB_FILENAME]!;
}

/** Test helper: open an in-memory DB with migrations applied. */
export async function openMemoryDb(): Promise<Db> {
  const db = await SQLite.openDatabaseAsync(':memory:');
  await db.execAsync('PRAGMA foreign_keys = ON;');
  await migrate(db);
  return db;
}

export async function migrate(db: Db, maxVersion = Number.POSITIVE_INFINITY): Promise<void> {
  await db.execAsync(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      version INTEGER PRIMARY KEY,
      applied_at TEXT NOT NULL
    );
  `);
  const rows = await db.getAllAsync<{ version: number }>('SELECT version FROM schema_migrations');
  const applied = new Set(rows.map((r) => r.version));
  const pendingVersions = MIGRATIONS.filter(
    (m) => m.version <= maxVersion && !applied.has(m.version),
  ).map((m) => m.version);
  const isSchemaUpgrade = applied.size > 0 && pendingVersions.length > 0;
  if (isSchemaUpgrade) {
    const restoreSvc = require('../../domain/services/restoreProtocolService') as typeof import('../../domain/services/restoreProtocolService');
    const resume = await restoreSvc.resumePendingRestoreIfAny(db);
    if (resume.corruptJournal) {
      throw new Error(resume.message ?? 'Journal de restauration corrompu');
    }
    // require évite dépendance circulaire client ↔ backup au chargement du module
    const { runPreMigrationAutoBackupOrThrow } = require('../../domain/services/autoBackupService') as typeof import('../../domain/services/autoBackupService');
    await runPreMigrationAutoBackupOrThrow(db, pendingVersions);
  }
  for (const m of MIGRATIONS) {
    if (m.version > maxVersion) break;
    if (applied.has(m.version)) continue;
    if (m.version === 42) {
      const { repairLegacyLifestyleAchievementStarCredits } = require('../../domain/services/lifestyleAchievementStarRepair') as typeof import('../../domain/services/lifestyleAchievementStarRepair');
      await db.withTransactionAsync(async () => {
        await repairLegacyLifestyleAchievementStarCredits(db);
        await db.runAsync(
          'INSERT OR IGNORE INTO schema_migrations (version, applied_at) VALUES (?, ?)',
          m.version,
          new Date().toISOString(),
        );
      });
      continue;
    }
    if (m.version === 23 || m.version === 26) {
      await db.execAsync('PRAGMA foreign_keys = OFF;');
      try {
        await db.withTransactionAsync(async () => {
          if (m.version === 23) {
            await db.execAsync(migration023PornTablesSql);
            if (!(await challengeSessionsSupportsNoPorn(db))) {
              await db.execAsync(migration023ChallengeRebuildSql);
            }
          } else {
            await db.execAsync(migration026VoluntaryMainCloseSql);
          }
          await db.runAsync(
            'INSERT OR IGNORE INTO schema_migrations (version, applied_at) VALUES (?, ?)',
            m.version,
            new Date().toISOString(),
          );
        });
      } finally {
        await db.execAsync('PRAGMA foreign_keys = ON;');
      }
      continue;
    }
    await db.withTransactionAsync(async () => {
      await db.execAsync(m.sql);
      await db.runAsync(
        'INSERT OR IGNORE INTO schema_migrations (version, applied_at) VALUES (?, ?)',
        m.version,
        new Date().toISOString(),
      );
    });
  }
}

