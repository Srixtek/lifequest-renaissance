import * as FileSystem from 'expo-file-system/legacy';
import JSZip from 'jszip';
import type { Db } from '../../data/db/client';
import type { SqlRunner } from '../../data/db/sqlRunner';
import { migrate } from '../../data/db/client';
import * as kingdomRepo from '../../data/db/repositories/kingdomRepo';
import * as sportRepo from '../../data/db/repositories/sportRepo';
import { reconcileAllHabitProjectionsFromTrackers } from './habitTrackerProjectionService';
import {
  BACKUP_FORMAT,
  BACKUP_MANIFEST_VERSION,
  REQUIRED_BACKUP_TABLES,
  TABLES,
} from './backupManifest';
import { sha256HexUtf8 } from './backupDigest';
import { buildProgressionFingerprintFromData } from './progressionSnapshotService';

export { TABLES } from './backupManifest';

/** Évite imports concurrents (gate QA + migrate) — UNIQUE schema_migrations. */
let importBackupPayloadChain: Promise<unknown> = Promise.resolve();

/** Ordre enfants → parents (FK) pour un vidage sans orphelins. */
const WIPE_ORDER: readonly string[] = [
  'economy_compensation_traces',
  'gold_compensation_debt',
  'real_action_policy_versions',
  'quest_evidence_allocations',
  'real_action_base_rewards',
  'weekly_quest_offers',
  'weekly_quest_sets',
  'quest_evidence_claims',
  'daily_quest_offers',
  'daily_quest_sets',
  'divers_events',
  'divers_completions',
  'divers_day_slots',
  'proches_events',
  'proches_corrections',
  'proches_calls',
  'proches_weekly_goals',
  'proches_contacts',
  'sport_events',
  'sport_corrections',
  'sport_sessions',
  'sport_goals',
  'sport_activities',
  'alcohol_abstinence_events',
  'alcohol_abstinence_claims',
  'alcohol_abstinence_sessions',
  'alcohol_events',
  'alcohol_weekly_goals',
  'alcohol_start_markers',
  'alcohol_zero_days',
  'alcohol_corrections',
  'alcohol_consumptions',
  'vape_events',
  'vape_main_claims',
  'vape_main_sessions',
  'porn_events',
  'porn_main_claims',
  'porn_main_sessions',
  'adaptive_challenge_attempts',
  'adaptive_challenge_records',
  'adaptive_challenge_state',
  'challenge_sessions',
  'daily_reward_goals',
  'tracking_events',
  'goal_versions',
  'goal_definitions',
  'journal_entries',
  'coping_sessions',
  'xp_ledger',
  'wallet_ledger',
  'inventory_items',
  'equipment_slots',
  'quest_instances',
  'story_flags',
  'combat_victory_log',
  'hero_skill_unlocks',
  'forged_equipment',
  'personal_quest_history',
  'personal_quest_definitions',
  'renewable_quest_history',
  'renewable_quest_instances',
  'kingdom_combat',
  'kingdom_campaign',
  'kingdom_buildings',
  'character_progress',
  'adventure_state',
  'daily_reward_days',
  'profiles',
  'settings',
  'backup_metadata',
  'lifestyle_routine_step_states',
  'lifestyle_routine_runs',
  'lifestyle_routine_steps',
  'lifestyle_routines',
  'lifestyle_points_ledger',
  'lifestyle_achievement_unlocks',
];

export type WipeUserDataOptions = {
  skipTables?: ReadonlySet<string>;
  /** Restauration ancienne sauvegarde : ignorer uniquement les tables absentes. */
  tolerateMissingTables?: boolean;
  preserveStoryFlagKeys?: readonly string[];
};

export class WipeUserDataError extends Error {
  constructor(
    message: string,
    readonly table?: string,
  ) {
    super(message);
    this.name = 'WipeUserDataError';
  }
}

function isMissingTableError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  return /no such table/i.test(msg);
}

/** Vidage métier pour restauration fichier ou réinitialisation volontaire (conserve schema_migrations). */
export async function wipeUserDataTables(db: Db, opts?: WipeUserDataOptions): Promise<void> {
  const tolerate = opts?.tolerateMissingTables ?? false;
  const preserveFlags = opts?.preserveStoryFlagKeys ?? [];

  for (const t of WIPE_ORDER) {
    if (opts?.skipTables?.has(t)) continue;
    try {
      if (t === 'story_flags' && preserveFlags.length > 0) {
        const placeholders = preserveFlags.map(() => '?').join(',');
        await db.runAsync(`DELETE FROM story_flags WHERE key NOT IN (${placeholders})`, ...preserveFlags);
      } else {
        // runAsync (not execAsync) — execAsync peut committer la transaction expo-sqlite en cours.
        await db.runAsync(`DELETE FROM ${t}`);
      }
    } catch (err) {
      if (tolerate && isMissingTableError(err)) continue;
      throw new WipeUserDataError(err instanceof Error ? err.message : `Vidage impossible : ${t}`, t);
    }
  }
}

export interface BackupPreview {
  pseudo: string | null;
  goalCount: number;
  xpTotal: number;
  exportedAt: string;
  appVersion: string;
}

export class BackupExportError extends Error {
  constructor(
    message: string,
    readonly table?: string,
  ) {
    super(message);
    this.name = 'BackupExportError';
  }
}

type DumpConn = Db | SqlRunner;

const PERSONAL_BACKUP_TABLES: readonly string[] = ['personal_quest_definitions', 'personal_quest_history'];

const LIFESTYLE_SCHEMA_TABLES: readonly { fromVersion: number; tables: readonly string[] }[] = [
  { fromVersion: 38, tables: ['lifestyle_points_ledger'] },
  { fromVersion: 39, tables: ['lifestyle_achievement_unlocks'] },
  { fromVersion: 40, tables: ['lifestyle_routines', 'lifestyle_routine_steps', 'lifestyle_routine_runs', 'lifestyle_routine_step_states'] },
];

async function schemaMaxVersion(conn: DumpConn): Promise<number> {
  try {
    const rows = await conn.getAllAsync<{ version: number }>('SELECT version FROM schema_migrations');
    return rows.reduce((m, r) => Math.max(m, Number(r.version)), 0);
  } catch {
    return 0;
  }
}

async function tableExists(conn: DumpConn, table: string): Promise<boolean> {
  const r = await conn.getFirstAsync<{ c: number }>(
    `SELECT COUNT(*) AS c FROM sqlite_master WHERE type='table' AND name=?`,
    table,
  );
  return Number(r?.c ?? 0) > 0;
}

async function dumpDb(conn: DumpConn): Promise<Record<string, any[]>> {
  const schemaMax = await schemaMaxVersion(conn);
  const data: Record<string, any[]> = {};
  for (const t of TABLES) {
    const exists = await tableExists(conn, t);
    if (!exists) {
      if (schemaMax >= 37 && PERSONAL_BACKUP_TABLES.includes(t)) {
        throw new BackupExportError(`Table perso absente (schéma ${schemaMax}) : ${t}`, t);
      }
      for (const rule of LIFESTYLE_SCHEMA_TABLES) {
        if (schemaMax >= rule.fromVersion && rule.tables.includes(t)) {
          throw new BackupExportError(`Table Lifestyle absente (schéma ${schemaMax}) : ${t}`, t);
        }
      }
      data[t] = [];
      continue;
    }
    try {
      data[t] = await conn.getAllAsync(`SELECT * FROM ${t}`);
    } catch {
      if (REQUIRED_BACKUP_TABLES.includes(t)) {
        throw new BackupExportError(`Lecture obligatoire impossible : ${t}`, t);
      }
      throw new BackupExportError(`Table illisible : ${t}`, t);
    }
  }
  return data;
}

async function buildManifestFromData(data: Record<string, any[]>, appVersion: string, dataSha256: string) {
  const exportedAt = new Date().toISOString();
  const fingerprint = await buildProgressionFingerprintFromData(data);
  return {
    format: BACKUP_FORMAT,
    version: BACKUP_MANIFEST_VERSION,
    appVersion,
    exportedAt,
    tables: TABLES,
    schemaMaxVersion: fingerprint.schemaMaxVersion,
    dataSha256,
    progression: {
      pseudo: fingerprint.pseudo,
      goldBalance: fingerprint.goldBalance,
      shardBalance: fingerprint.shardBalance,
      totalXp: fingerprint.totalXp,
      level: fingerprint.level,
      goalCount: fingerprint.goalCount,
      campaignHighestUnlocked: fingerprint.campaignHighestUnlocked,
      contentSha256: fingerprint.contentSha256,
    },
    tableRowCounts: fingerprint.tableRowCounts,
  };
}

export async function exportBackupPayload(db: Db, appVersion = '0.1.0'): Promise<{
  manifest: Record<string, unknown>;
  data: Record<string, any[]>;
}> {
  let data!: Record<string, any[]>;
  let manifest!: Record<string, unknown>;
  const snapshot = async (conn: DumpConn) => {
    data = await dumpDb(conn);
    const dataJson = JSON.stringify(data);
    const dataSha256 = await sha256HexUtf8(dataJson);
    manifest = await buildManifestFromData(data, appVersion, dataSha256);
  };
  if (typeof db.withExclusiveTransactionAsync === 'function') {
    await db.withExclusiveTransactionAsync(async (tx) => {
      await snapshot(tx as DumpConn);
    });
  } else {
    await snapshot(db);
  }
  return { manifest: manifest!, data: data! };
}

export async function exportBackup(db: Db, appVersion = '0.1.0'): Promise<{ uri: string; preview: BackupPreview }> {
  const { manifest, data } = await exportBackupPayload(db, appVersion);
  const exportedAt = String(manifest.exportedAt);
  const dataJson = JSON.stringify(data);
  const zip = new JSZip();
  zip.file('manifest.json', JSON.stringify(manifest, null, 2));
  zip.file('data.json', dataJson);
  const base64 = await zip.generateAsync({ type: 'base64' });
  const dir = FileSystem.cacheDirectory ?? FileSystem.documentDirectory ?? '';
  const uri = `${dir}lifequest-${exportedAt.slice(0, 10)}.lqbackup`;
  await FileSystem.writeAsStringAsync(uri, base64, { encoding: FileSystem.EncodingType.Base64 });
  await db.runAsync(
    `INSERT INTO backup_metadata (id, last_export_at, last_import_at, app_version)
     VALUES (1, ?, NULL, ?)
     ON CONFLICT(id) DO UPDATE SET last_export_at=excluded.last_export_at, app_version=excluded.app_version`,
    exportedAt,
    appVersion,
  );
  const profile = data.profiles?.[0];
  const xpTotal = (data.xp_ledger ?? []).reduce((s: number, r: any) => s + (r.xp_amount ?? 0), 0);
  return {
    uri,
    preview: {
      pseudo: profile?.pseudo ?? null,
      goalCount: (data.goal_definitions ?? []).length,
      xpTotal,
      exportedAt,
      appVersion,
    },
  };
}

/** Lignes kingdom_combat exportées en 008 (intent « power », colonnes v2 absentes). */
function normalizeKingdomCombatImportRow(row: Record<string, unknown>): Record<string, unknown> {
  const out = { ...row };
  const intent = String(out.enemy_intent ?? 'normal');
  if (intent === 'power') {
    out.enemy_intent = 'heavy';
  } else if (intent !== 'normal' && intent !== 'heavy' && intent !== 'brace') {
    out.enemy_intent = 'normal';
  }
  if (out.enemy_id === undefined || out.enemy_id === null) {
    out.enemy_id = 'thorn_guardian';
  }
  if (out.enemy_intent_index === undefined || out.enemy_intent_index === null) {
    out.enemy_intent_index = 0;
  }
  if (out.concentration === undefined || out.concentration === null) {
    const cd = Number(out.skill_cooldown ?? 0);
    if (cd >= 2) out.concentration = 0;
    else if (cd === 1) out.concentration = 1;
    else out.concentration = 1;
  }
  if (out.enemy_phase === undefined || out.enemy_phase === null) {
    out.enemy_phase = 0;
  }
  if (out.combat_mode === undefined || out.combat_mode === null) {
    out.combat_mode = 'arena';
  }
  return out;
}

export async function previewBackup(uri: string): Promise<BackupPreview> {
  const base64 = await FileSystem.readAsStringAsync(uri, { encoding: FileSystem.EncodingType.Base64 });
  const zip = await JSZip.loadAsync(base64, { base64: true });
  const manifest = JSON.parse(await zip.file('manifest.json')!.async('string'));
  const data = JSON.parse(await zip.file('data.json')!.async('string'));
  const profile = data.profiles?.[0];
  const xpTotal = (data.xp_ledger ?? []).reduce((s: number, r: any) => s + (r.xp_amount ?? 0), 0);
  return {
    pseudo: profile?.pseudo ?? null,
    goalCount: (data.goal_definitions ?? []).length,
    xpTotal,
    exportedAt: manifest.exportedAt,
    appVersion: manifest.appVersion,
  };
}

/** Applique un dump JSON (tests node:sqlite et import fichier). */
export async function importBackupPayload(
  db: Db,
  manifest: { format?: string; appVersion?: string },
  data: Record<string, any[]>,
): Promise<void> {
  const run = async () => {
  if (manifest.format !== BACKUP_FORMAT) throw new Error('Format de sauvegarde inconnu');

  const preMigrations = await db.getAllAsync<{ version: number; applied_at: string }>(
    'SELECT version, applied_at FROM schema_migrations',
  );
  const preMaxVersion = preMigrations.reduce((m, r) => Math.max(m, r.version), 0);

  const applyImport = async (conn: Db) => {
    const skip = new Set<string>();
    if (data.real_action_policy_versions === undefined) {
      skip.add('real_action_policy_versions');
    }
    await wipeUserDataTables(conn, { skipTables: skip, tolerateMissingTables: true });

    for (const t of TABLES) {
      if (t === 'schema_migrations') continue;
      const rows = data[t] ?? [];
      for (const raw of rows) {
        const row = t === 'kingdom_combat' ? normalizeKingdomCombatImportRow(raw) : raw;
        const keys = Object.keys(row);
        if (!keys.length) continue;
        const placeholders = keys.map(() => '?').join(',');
        await conn.runAsync(
          `INSERT OR REPLACE INTO ${t} (${keys.join(',')}) VALUES (${placeholders})`,
          ...keys.map((k) => row[k]),
        );
      }
    }

    const backupMigrations = data.schema_migrations ?? [];
    const migrationsByVersion = new Map<number, { version: number; applied_at: string }>();
    for (const row of backupMigrations) {
      migrationsByVersion.set(row.version, row);
    }
    for (const row of migrationsByVersion.values()) {
      await conn.runAsync(
        `INSERT OR REPLACE INTO schema_migrations (version, applied_at) VALUES (?, ?)`,
        row.version,
        row.applied_at,
      );
    }

    const importedMax = [...migrationsByVersion.keys()].reduce((m, v) => Math.max(m, v), 0);
    if (preMaxVersion > importedMax) {
      for (const row of preMigrations) {
        if (row.version > importedMax) {
          await conn.runAsync(
            `INSERT OR IGNORE INTO schema_migrations (version, applied_at) VALUES (?, ?)`,
            row.version,
            row.applied_at,
          );
        }
      }
    }

    await conn.runAsync(
      `INSERT INTO backup_metadata (id, last_export_at, last_import_at, app_version)
       VALUES (1, NULL, ?, ?)
       ON CONFLICT(id) DO UPDATE SET last_import_at=excluded.last_import_at, app_version=excluded.app_version`,
      new Date().toISOString(),
      manifest.appVersion ?? '0.1.0',
    );
  };

  if (typeof db.withExclusiveTransactionAsync === 'function') {
    await db.withExclusiveTransactionAsync(async (tx) => {
      await applyImport(tx as Db);
    });
  } else {
    await db.withTransactionAsync(async () => {
      await applyImport(db);
    });
  }

  await migrate(db);
  await sportRepo.ensureActivities(db);
  await kingdomRepo.ensureKingdomDefaults(db);
  await reconcileAllHabitProjectionsFromTrackers(db);
  };

  const next = importBackupPayloadChain.then(run, run);
  importBackupPayloadChain = next.catch(() => undefined);
  return next;
}

/** Full replace import. Caller should export a safety backup first. */
export async function importBackup(db: Db, uri: string): Promise<BackupPreview> {
  const base64 = await FileSystem.readAsStringAsync(uri, { encoding: FileSystem.EncodingType.Base64 });
  const zip = await JSZip.loadAsync(base64, { base64: true });
  const manifest = JSON.parse(await zip.file('manifest.json')!.async('string'));
  const data = JSON.parse(await zip.file('data.json')!.async('string')) as Record<string, any[]>;
  await importBackupPayload(db, manifest, data);
  return previewBackup(uri);
}