import * as settingsRepo from '../../data/db/repositories/settingsRepo';
import type { Db } from '../../data/db/client';
import { importBackupPayload } from './backupService';

const PROTOCOL_KEY = 'backup_restore_protocol_v1';

export type RestoreProtocolPhase = 'importing' | 'needs_rollback';

export interface RestoreProtocolState {
  phase: RestoreProtocolPhase;
  startedAt: string;
  safetyManifest: Record<string, unknown>;
  safetyData: Record<string, any[]>;
  message?: string;
}

export async function readRestoreProtocol(db: Db): Promise<RestoreProtocolState | null> {
  const raw = await settingsRepo.getSetting(db, PROTOCOL_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as RestoreProtocolState;
  } catch {
    return null;
  }
}

export async function writeRestoreProtocol(db: Db, state: RestoreProtocolState | null): Promise<void> {
  if (!state) {
    await settingsRepo.setSetting(db, PROTOCOL_KEY, '');
    return;
  }
  await settingsRepo.setSetting(db, PROTOCOL_KEY, JSON.stringify(state));
}

/** Reprise au boot : rollback si une restauration a été interrompue après écrasement. */
export async function resumePendingRestoreIfAny(db: Db): Promise<{ resumed: boolean; message?: string }> {
  const state = await readRestoreProtocol(db);
  if (!state) return { resumed: false };
  if (state.phase === 'importing' || state.phase === 'needs_rollback') {
    await importBackupPayload(db, state.safetyManifest, state.safetyData);
    await writeRestoreProtocol(db, null);
    return {
      resumed: true,
      message:
        state.message ??
        'Une restauration interrompue a été annulée — données précédentes récupérées depuis la sauvegarde de sécurité.',
    };
  }
  await writeRestoreProtocol(db, null);
  return { resumed: false };
}