import * as SQLite from 'expo-sqlite';
import type { Db } from '../../data/db/client';
import { PERSONAL_DB_FILENAME } from '../../data/db/dbIdentity';

export const PREMIGRATION_SNAPSHOT_DB = 'lifequest-premigration-snapshot.db';

export function isPersonalDatabaseFile(db: Db): boolean {
  if (process.env.JEST_WORKER_ID) return false;
  const path = db.databasePath ?? '';
  return path.includes(PERSONAL_DB_FILENAME);
}

/** Copie SQLite atomique via backup API native (si disponible). */
export async function createPhysicalDbSnapshot(source: Db): Promise<boolean> {
  if (process.env.JEST_WORKER_ID) return false;
  try {
    await SQLite.deleteDatabaseAsync(PREMIGRATION_SNAPSHOT_DB).catch(() => undefined);
    const dest = await SQLite.openDatabaseAsync(PREMIGRATION_SNAPSHOT_DB);
    try {
      await SQLite.backupDatabaseAsync({ sourceDatabase: source, destDatabase: dest });
    } finally {
      await dest.closeAsync();
    }
    return true;
  } catch {
    return false;
  }
}