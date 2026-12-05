import * as FileSystem from 'expo-file-system/legacy';
import * as SQLite from 'expo-sqlite';
import JSZip from 'jszip';
import type { Db } from '../../data/db/client';
import { migrate } from '../../data/db/client';
import { PERSONAL_DB_FILENAME } from '../../data/db/dbIdentity';
import {
  exportBackup,
  exportBackupPayload,
  importBackupPayload,
  type BackupPreview,
} from './backupService';
import { sha256HexUtf8 } from './backupDigest';
import { BACKUP_FORMAT, REQUIRED_BACKUP_TABLES } from './backupManifest';
import { runDatabaseIntegrity, type IntegrityReport } from './databaseIntegrityService';
import {
  buildProgressionFingerprint,
  progressionFingerprintsEqual,
  type ProgressionFingerprint,
} from './progressionSnapshotService';

const STAGING_DB = 'lifequest-restore-staging.db';

export interface ParsedBackup {
  manifest: Record<string, unknown>;
  data: Record<string, any[]>;
  dataJson: string;
  dataSha256: string;
}

export interface RestoreValidation {
  ok: boolean;
  errors: string[];
  integrity: IntegrityReport | null;
  preview: BackupPreview | null;
  fingerprint: ProgressionFingerprint | null;
}

export async function parseBackupFile(uri: string): Promise<ParsedBackup> {
  const base64 = await FileSystem.readAsStringAsync(uri, { encoding: FileSystem.EncodingType.Base64 });
  const zip = await JSZip.loadAsync(base64, { base64: true });
  const manifest = JSON.parse(await zip.file('manifest.json')!.async('string'));
  const dataJson = await zip.file('data.json')!.async('string');
  const data = JSON.parse(dataJson) as Record<string, any[]>;
  const dataSha256 = await sha256HexUtf8(dataJson);
  return { manifest, data, dataJson, dataSha256 };
}

export function validateParsedBackup(parsed: ParsedBackup): string[] {
  const errors: string[] = [];
  if (parsed.manifest.format !== BACKUP_FORMAT) {
    errors.push('Format de sauvegarde inconnu');
  }
  const expectedSha = parsed.manifest.dataSha256 as string | undefined;
  if (expectedSha && expectedSha !== parsed.dataSha256) {
    errors.push('Empreinte SHA-256 invalide (fichier altéré)');
  }
  for (const t of REQUIRED_BACKUP_TABLES) {
    if (!(t in parsed.data)) {
      errors.push(`Table obligatoire absente : ${t}`);
      continue;
    }
    if (t === 'profiles' && (!parsed.data.profiles?.length)) {
      errors.push('Sauvegarde sans profil');
    }
  }
  return errors;
}

async function openStagingDb(): Promise<Db> {
  await SQLite.deleteDatabaseAsync(STAGING_DB).catch(() => undefined);
  const db = await SQLite.openDatabaseAsync(STAGING_DB);
  await db.execAsync('PRAGMA foreign_keys = ON;');
  await migrate(db);
  return db;
}

export async function validateBackupOnStaging(parsed: ParsedBackup): Promise<RestoreValidation> {
  const formatErrors = validateParsedBackup(parsed);
  if (formatErrors.length) {
    return { ok: false, errors: formatErrors, integrity: null, preview: null, fingerprint: null };
  }

  const staging = await openStagingDb();
  try {
    await importBackupPayload(staging, parsed.manifest, parsed.data);
    const integrity = await runDatabaseIntegrity(staging);
    const fingerprint = await buildProgressionFingerprint(staging);
    const profile = parsed.data.profiles?.[0];
    const xpTotal = (parsed.data.xp_ledger ?? []).reduce((s: number, r: any) => s + (r.xp_amount ?? 0), 0);
    const preview: BackupPreview = {
      pseudo: profile?.pseudo ?? null,
      goalCount: (parsed.data.goal_definitions ?? []).length,
      xpTotal,
      exportedAt: String(parsed.manifest.exportedAt ?? ''),
      appVersion: String(parsed.manifest.appVersion ?? ''),
    };
    const errors = integrity.ok ? [] : integrity.issues.map((i) => i.message);
    return { ok: errors.length === 0, errors, integrity, preview, fingerprint };
  } finally {
    await SQLite.deleteDatabaseAsync(STAGING_DB).catch(() => undefined);
  }
}

export interface SecureRestoreResult {
  ok: boolean;
  message: string;
  safetyBackupUri?: string;
  before?: ProgressionFingerprint;
  after?: ProgressionFingerprint;
}

/** Restauration sur la base active après validation staging + export de sécurité. */
export async function secureRestoreFromParsed(
  targetDb: Db,
  parsed: ParsedBackup,
): Promise<SecureRestoreResult> {
  const validation = await validateBackupOnStaging(parsed);
  if (!validation.ok) {
    return { ok: false, message: validation.errors.join(' · ') || 'Sauvegarde invalide' };
  }

  const before = await buildProgressionFingerprint(targetDb);
  const safety = await exportBackup(targetDb);
  await importBackupPayload(targetDb, parsed.manifest, parsed.data);
  const integrity = await runDatabaseIntegrity(targetDb);
  if (!integrity.ok) {
    return {
      ok: false,
      message: `Restauration annulée après échec intégrité : ${integrity.issues.map((i) => i.message).join(' · ')}`,
      safetyBackupUri: safety.uri,
      before,
    };
  }
  const after = await buildProgressionFingerprint(targetDb);
  if (!progressionFingerprintsEqual(before, after) && validation.fingerprint && !progressionFingerprintsEqual(validation.fingerprint, after)) {
    return {
      ok: true,
      message: 'Restauration terminée — progression alignée sur la sauvegarde importée',
      safetyBackupUri: safety.uri,
      before,
      after,
    };
  }
  return {
    ok: true,
    message: 'Restauration terminée',
    safetyBackupUri: safety.uri,
    before,
    after,
  };
}

export async function secureRestoreFromUri(targetDb: Db, uri: string): Promise<SecureRestoreResult> {
  const parsed = await parseBackupFile(uri);
  return secureRestoreFromParsed(targetDb, parsed);
}

/** Tests node : validation sans module SQLite natif staging fichier. */
export async function validateBackupPayloadOnDb(
  db: Db,
  manifest: Record<string, unknown>,
  data: Record<string, any[]>,
): Promise<RestoreValidation> {
  const dataJson = JSON.stringify(data);
  const parsed: ParsedBackup = {
    manifest,
    data,
    dataJson,
    dataSha256: await sha256HexUtf8(dataJson),
  };
  const formatErrors = validateParsedBackup(parsed);
  if (formatErrors.length) {
    return { ok: false, errors: formatErrors, integrity: null, preview: null, fingerprint: null };
  }
  await importBackupPayload(db, manifest, data);
  const integrity = await runDatabaseIntegrity(db);
  const fingerprint = await buildProgressionFingerprint(db);
  const errors = integrity.ok ? [] : integrity.issues.map((i) => i.message);
  return {
    ok: errors.length === 0,
    errors,
    integrity,
    preview: null,
    fingerprint,
  };
}

export const STAGING_DB_FILENAME = STAGING_DB;
export const PERSONAL_DB_NAME = PERSONAL_DB_FILENAME;