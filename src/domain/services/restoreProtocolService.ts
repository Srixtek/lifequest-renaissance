import * as FileSystem from 'expo-file-system/legacy';
import type { Db } from '../../data/db/client';
import { importBackupPayload } from './backupService';
import { runDatabaseIntegrity } from './databaseIntegrityService';
import {
  buildProgressionFingerprint,
  buildProgressionFingerprintFromData,
  progressionFingerprintsEqual,
} from './progressionSnapshotService';

const PROTOCOL_BASENAME = 'lifequest-restore-protocol.json';

export type RestoreProtocolPhase = 'importing' | 'needs_rollback';

export interface RestoreProtocolState {
  phase: RestoreProtocolPhase;
  startedAt: string;
  safetyManifest: Record<string, unknown>;
  safetyData: Record<string, any[]>;
  message?: string;
}

const jestProtocolStore = new Map<string, string>();

function protocolUri(): string {
  const root = FileSystem.documentDirectory ?? FileSystem.cacheDirectory ?? '';
  return `${root}${PROTOCOL_BASENAME}`;
}

async function readProtocolRaw(): Promise<string | null> {
  if (process.env.JEST_WORKER_ID) {
    const v = jestProtocolStore.get('protocol');
    return v === undefined || v === '' ? null : v;
  }
  try {
    const raw = await FileSystem.readAsStringAsync(protocolUri());
    return raw?.trim() ? raw : null;
  } catch {
    return null;
  }
}

async function writeProtocolRaw(raw: string | null): Promise<void> {
  if (process.env.JEST_WORKER_ID) {
    if (!raw) jestProtocolStore.delete('protocol');
    else jestProtocolStore.set('protocol', raw);
    return;
  }
  const uri = protocolUri();
  if (!raw) {
    await FileSystem.deleteAsync(uri, { idempotent: true }).catch(() => undefined);
    return;
  }
  await FileSystem.writeAsStringAsync(uri, raw);
}

/** Test helper — journal hors base SQLite. */
export function __clearRestoreProtocolForTests(): void {
  jestProtocolStore.clear();
}

export function __setRestoreProtocolRawForTests(raw: string): void {
  jestProtocolStore.set('protocol', raw);
}

export type RestoreProtocolRead =
  | { status: 'absent' }
  | { status: 'corrupt'; rawPreview: string }
  | { status: 'ready'; state: RestoreProtocolState };

export async function readRestoreProtocolDetailed(_db: Db): Promise<RestoreProtocolRead> {
  const raw = await readProtocolRaw();
  if (!raw) return { status: 'absent' };
  try {
    const state = JSON.parse(raw) as RestoreProtocolState;
    if (!state?.phase || !state.safetyManifest || !state.safetyData) {
      return { status: 'corrupt', rawPreview: raw.slice(0, 120) };
    }
    return { status: 'ready', state };
  } catch {
    return { status: 'corrupt', rawPreview: raw.slice(0, 120) };
  }
}

export async function readRestoreProtocol(_db: Db): Promise<RestoreProtocolState | null> {
  const read = await readRestoreProtocolDetailed(_db);
  return read.status === 'ready' ? read.state : null;
}

export async function writeRestoreProtocol(_db: Db, state: RestoreProtocolState | null): Promise<void> {
  if (!state) {
    await writeProtocolRaw(null);
    return;
  }
  await writeProtocolRaw(JSON.stringify(state));
}

async function rollbackFromSafetyPayload(
  db: Db,
  safetyManifest: Record<string, unknown>,
  safetyData: Record<string, any[]>,
): Promise<{ ok: boolean; rolledBack: boolean; message: string }> {
  const expected = await buildProgressionFingerprintFromData(safetyData);
  await importBackupPayload(db, safetyManifest, safetyData);
  const integrity = await runDatabaseIntegrity(db);
  if (!integrity.ok) {
    return {
      ok: false,
      rolledBack: false,
      message: `Reprise échouée — intégrité après rollback : ${integrity.issues.map((i) => i.message).join(' · ')}`,
    };
  }
  const after = await buildProgressionFingerprint(db);
  if (!progressionFingerprintsEqual(expected, after)) {
    return {
      ok: false,
      rolledBack: false,
      message: 'Reprise échouée — empreinte après rollback ≠ sauvegarde de sécurité',
    };
  }
  return { ok: true, rolledBack: true, message: '' };
}

/** Reprise au boot : rollback si une restauration a été interrompue après écrasement. */
export async function resumePendingRestoreIfAny(db: Db): Promise<{
  resumed: boolean;
  rolledBack?: boolean;
  message?: string;
  corruptJournal?: boolean;
}> {
  const read = await readRestoreProtocolDetailed(db);
  if (read.status === 'corrupt') {
    return {
      resumed: false,
      corruptJournal: true,
      message:
        'Journal de restauration illisible — ne pas migrer. Exportez une sauvegarde manuelle ou contactez le support avant de continuer.',
    };
  }
  if (read.status === 'absent') return { resumed: false };
  const state = read.state;
  if (state.phase === 'importing' || state.phase === 'needs_rollback') {
    const result = await rollbackFromSafetyPayload(db, state.safetyManifest, state.safetyData);
    if (result.ok) {
      await writeRestoreProtocol(db, null);
      return {
        resumed: true,
        rolledBack: true,
        message:
          state.message ??
          'Une restauration interrompue a été annulée — données précédentes récupérées depuis la sauvegarde de sécurité.',
      };
    }
    return { resumed: false, rolledBack: false, message: result.message };
  }
  await writeRestoreProtocol(db, null);
  return { resumed: false };
}