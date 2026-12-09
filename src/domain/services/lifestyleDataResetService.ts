import type { Db } from '../../data/db/client';
import { wipeUserDataTables } from './backupService';
import { isAndroidInternalQaBuild } from '../../data/db/dbIdentity';

export const LIFESTYLE_RESET_CONFIRM_PHRASE = 'REINITIALISER';
export const VOLUNTARY_RESET_FLAG = 'lifestyle_voluntary_reset_v1';
export const RESET_BUSY_FLAG = 'lifestyle_reset_in_progress_v1';

export class LifestyleResetRejectedError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'LifestyleResetRejectedError';
  }
}

/** Normalise majuscules, espaces et accents pour la confirmation REINITIALISER. */
export function normalizeLifestyleResetConfirmation(input: string): string {
  return input
    .trim()
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/\s+/g, '')
    .toUpperCase();
}

export function lifestyleResetConfirmationAccepted(input: string): boolean {
  return normalizeLifestyleResetConfirmation(input) === LIFESTYLE_RESET_CONFIRM_PHRASE;
}

export async function isLifestyleResetInProgress(db: Db): Promise<boolean> {
  const row = await db.getFirstAsync<{ value: string }>(`SELECT value FROM story_flags WHERE key = ?`, RESET_BUSY_FLAG);
  return row?.value === '1';
}

async function runResetTransaction(conn: Db): Promise<void> {
  await conn.runAsync(
    `INSERT INTO story_flags (key, value) VALUES (?, '1') ON CONFLICT(key) DO UPDATE SET value = excluded.value`,
    RESET_BUSY_FLAG,
  );
  try {
    await wipeUserDataTables(conn, { preserveStoryFlagKeys: [RESET_BUSY_FLAG] });
    await conn.runAsync(
      `INSERT INTO story_flags (key, value) VALUES (?, '1') ON CONFLICT(key) DO UPDATE SET value = excluded.value`,
      VOLUNTARY_RESET_FLAG,
    );
  } finally {
    await conn.runAsync(`DELETE FROM story_flags WHERE key = ?`, RESET_BUSY_FLAG);
  }
}

/**
 * Réinitialisation volontaire : vide les tables métier, conserve le schéma SQL.
 * Le seed internal QA ne s’applique pas après un reset utilisateur (profil absent).
 */
export async function voluntaryLifestyleDataReset(db: Db, confirmation: string): Promise<void> {
  if (!lifestyleResetConfirmationAccepted(confirmation)) {
    throw new LifestyleResetRejectedError('Confirmation incorrecte.');
  }
  if (await isLifestyleResetInProgress(db)) {
    throw new LifestyleResetRejectedError('Une réinitialisation est déjà en cours.');
  }
  if (typeof db.withExclusiveTransactionAsync === 'function') {
    await db.withExclusiveTransactionAsync(async (tx) => {
      await runResetTransaction(tx as Db);
    });
    return;
  }
  await db.withTransactionAsync(async () => {
    await runResetTransaction(db);
  });
}

export async function wasVoluntaryReset(db: Db): Promise<boolean> {
  const row = await db.getFirstAsync<{ value: string }>(
    `SELECT value FROM story_flags WHERE key = ?`,
    VOLUNTARY_RESET_FLAG,
  );
  return row?.value === '1';
}

export function internalQaSeedAllowedAfterReset(): boolean {
  return isAndroidInternalQaBuild() && false;
}