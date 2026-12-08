import type { Db } from '../../data/db/client';
import { wipeUserDataTables } from './backupService';
import { isAndroidInternalQaBuild } from '../../data/db/dbIdentity';

export const LIFESTYLE_RESET_CONFIRM_PHRASE = 'REINITIALISER';
const VOLUNTARY_RESET_FLAG = 'lifestyle_voluntary_reset_v1';

export class LifestyleResetRejectedError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'LifestyleResetRejectedError';
  }
}

/**
 * Réinitialisation volontaire : vide les tables métier, conserve le schéma SQL.
 * Le seed internal QA ne s’applique pas après un reset utilisateur (profil absent).
 */
export async function voluntaryLifestyleDataReset(db: Db, confirmation: string): Promise<void> {
  if (confirmation.trim() !== LIFESTYLE_RESET_CONFIRM_PHRASE) {
    throw new LifestyleResetRejectedError('Confirmation incorrecte.');
  }
  await db.withTransactionAsync(async () => {
    await wipeUserDataTables(db);
    await db.runAsync(
      `INSERT INTO story_flags (key, value) VALUES (?, '1') ON CONFLICT(key) DO UPDATE SET value = excluded.value`,
      VOLUNTARY_RESET_FLAG,
    );
  });
}

export async function wasVoluntaryReset(db: Db): Promise<boolean> {
  const row = await db.getFirstAsync<{ value: string }>(`SELECT value FROM story_flags WHERE key = ?`, VOLUNTARY_RESET_FLAG);
  return row?.value === '1';
}

export function internalQaSeedAllowedAfterReset(): boolean {
  return isAndroidInternalQaBuild();
}