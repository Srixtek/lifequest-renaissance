import * as SQLite from 'expo-sqlite';
import type { Db } from '../../data/db/client';
import { PERSONAL_DB_FILENAME } from '../../data/db/dbIdentity';

/** Dernier snapshot prémigration validé (nom unique — les copies précédentes sont conservées). */
export const PREMIGRATION_SNAPSHOT_PREFIX = 'lifequest-premigration-';

export function isPremigrationPhysicalSnapshot(filename: string): boolean {
  return filename.startsWith(PREMIGRATION_SNAPSHOT_PREFIX) && filename.endsWith('.db');
}

export type PhysicalSnapshotResult =
  | { ok: false; reason?: string }
  | {
      ok: true;
      filename: string;
      createdAt: string;
      schemaMaxVersion: number;
      integrityOk: boolean;
      fkOk: boolean;
    };

export function isPersonalDatabaseFile(db: Db): boolean {
  if (process.env.JEST_WORKER_ID) return false;
  const path = db.databasePath ?? '';
  return path.includes(PERSONAL_DB_FILENAME);
}

async function readSchemaMaxVersion(db: Db): Promise<number> {
  try {
    const row = await db.getFirstAsync<{ v: number | null }>(
      'SELECT MAX(version) AS v FROM schema_migrations',
    );
    return Number(row?.v ?? 0);
  } catch {
    return 0;
  }
}

async function verifyPhysicalCopy(dest: Db): Promise<{ integrityOk: boolean; fkOk: boolean }> {
  let integrityOk = false;
  let fkOk = true;
  try {
    const ic = await dest.getFirstAsync<{ integrity_check: string }>('PRAGMA integrity_check');
    integrityOk = ic?.integrity_check === 'ok';
  } catch {
    integrityOk = false;
  }
  try {
    const fk = await dest.getAllAsync<{ table: string; rowid: number; parent: string }>(
      'PRAGMA foreign_key_check',
    );
    fkOk = fk.length === 0;
  } catch {
    fkOk = false;
  }
  return { integrityOk, fkOk };
}

/** Copie SQLite atomique — nom unique, anciennes copies conservées jusqu'à rotation manuelle/auto. */
export async function createPhysicalDbSnapshot(source: Db): Promise<PhysicalSnapshotResult> {
  if (process.env.JEST_WORKER_ID) {
    return { ok: false, reason: 'jest' };
  }
  const createdAt = new Date().toISOString();
  const filename = `${PREMIGRATION_SNAPSHOT_PREFIX}${createdAt.replace(/[:.]/g, '-')}.db`;
  const schemaMaxVersion = await readSchemaMaxVersion(source);
  try {
    const dest = await SQLite.openDatabaseAsync(filename);
    try {
      await SQLite.backupDatabaseAsync({ sourceDatabase: source, destDatabase: dest });
      const { integrityOk, fkOk } = await verifyPhysicalCopy(dest);
      if (!integrityOk) {
        return { ok: false, reason: 'integrity_check' };
      }
      return { ok: true, filename, createdAt, schemaMaxVersion, integrityOk, fkOk };
    } finally {
      await dest.closeAsync();
    }
  } catch (err) {
    return { ok: false, reason: err instanceof Error ? err.message : 'backup_failed' };
  }
}

/** @deprecated utiliser `createPhysicalDbSnapshot` — compat index legacy */
export const PREMIGRATION_SNAPSHOT_DB = `${PREMIGRATION_SNAPSHOT_PREFIX}legacy.db`;