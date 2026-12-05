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
import { BACKUP_FORMAT, BACKUP_MANIFEST_VERSION, REQUIRED_BACKUP_TABLES } from './backupManifest';
import { runDatabaseIntegrity, type IntegrityReport } from './databaseIntegrityService';
import {
  buildCanonicalProgressionSha256FromData,
  buildProgressionFingerprint,
  progressionFingerprintsEqual,
  type ProgressionFingerprint,
} from './progressionSnapshotService';
import { readRestoreProtocolDetailed, writeRestoreProtocol } from './restoreProtocolService';

const STAGING_DB = 'lifequest-restore-staging.db';

/** Limite prudente anti zip-bomb (~48 Mo encodé base64). */
export const MAX_BACKUP_BASE64_CHARS = 48 * 1024 * 1024;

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
  if (base64.length > MAX_BACKUP_BASE64_CHARS) {
    throw new Error('Fichier de sauvegarde trop volumineux');
  }
  const zip = await JSZip.loadAsync(base64, { base64: true });
  if (Object.keys(zip.files).length > 8) {
    throw new Error('Archive de sauvegarde invalide');
  }
  const manifestEntry = zip.file('manifest.json');
  const dataEntry = zip.file('data.json');
  if (!manifestEntry || !dataEntry) {
    throw new Error('Archive .lqbackup incomplète');
  }
  const manifest = JSON.parse(await manifestEntry.async('string'));
  const dataJson = await dataEntry.async('string');
  if (dataJson.length > MAX_BACKUP_BASE64_CHARS) {
    throw new Error('Contenu data.json trop volumineux');
  }
  const data = JSON.parse(dataJson) as Record<string, any[]>;
  const dataSha256 = await sha256HexUtf8(dataJson);
  return { manifest, data, dataJson, dataSha256 };
}

export async function validateParsedBackup(parsed: ParsedBackup): Promise<string[]> {
  const errors: string[] = [];
  if (parsed.manifest.format !== BACKUP_FORMAT) {
    errors.push('Format de sauvegarde inconnu');
    return errors;
  }
  const version = Number(parsed.manifest.version ?? 1);
  if (!Number.isFinite(version) || version < 1) {
    errors.push('Version de manifest inconnue');
    return errors;
  }
  if (version > BACKUP_MANIFEST_VERSION) {
    errors.push(`Version de manifest non supportée (v${version})`);
    return errors;
  }

  const expectedSha = parsed.manifest.dataSha256 as string | undefined;
  if (version >= BACKUP_MANIFEST_VERSION) {
    if (!expectedSha || typeof expectedSha !== 'string' || expectedSha.length !== 64) {
      errors.push('Manifest v2 : empreinte SHA-256 obligatoire');
    } else if (expectedSha !== parsed.dataSha256) {
      errors.push('Empreinte SHA-256 invalide (fichier altéré)');
    }
  } else if (version === 1) {
    if (expectedSha && expectedSha !== parsed.dataSha256) {
      errors.push('Empreinte SHA-256 invalide (fichier altéré)');
    }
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

  if (version >= BACKUP_MANIFEST_VERSION) {
    const manifestTables = parsed.manifest.tables as string[] | undefined;
    if (!manifestTables?.length) {
      errors.push('Manifest v2 : liste tables obligatoire');
    }
    const counts = parsed.manifest.tableRowCounts as Record<string, number> | undefined;
    if (!counts || typeof counts !== 'object') {
      errors.push('Manifest v2 : tableRowCounts obligatoire');
    } else {
      for (const t of REQUIRED_BACKUP_TABLES) {
        const actual = parsed.data[t]?.length ?? 0;
        if (counts[t] !== actual) {
          errors.push(`Comptage incohérent pour ${t}`);
        }
      }
    }
    const progression = parsed.manifest.progression as Record<string, unknown> | undefined;
    const contentSha = progression?.contentSha256;
    if (typeof contentSha !== 'string' || contentSha.length !== 64) {
      errors.push('Manifest v2 : empreinte progression obligatoire');
    } else {
      const computed = await buildCanonicalProgressionSha256FromData(parsed.data);
      if (contentSha !== computed) {
        errors.push('Empreinte progression invalide (contenu altéré)');
      }
    }
    const schemaFromManifest = Number(
      parsed.manifest.schemaMaxVersion ?? progression?.schemaMaxVersion ?? NaN,
    );
    const migrations = parsed.data.schema_migrations ?? [];
    const schemaFromData = migrations.reduce(
      (m: number, r: { version?: number }) => Math.max(m, Number(r.version ?? 0)),
      0,
    );
    if (Number.isFinite(schemaFromManifest) && schemaFromManifest !== schemaFromData) {
      errors.push('Schéma manifest incohérent avec schema_migrations');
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

async function closeStagingDb(staging: Db): Promise<void> {
  try {
    await staging.closeAsync();
  } catch {
    /* ignore */
  }
  await SQLite.deleteDatabaseAsync(STAGING_DB).catch(() => undefined);
}

export async function validateBackupOnStaging(parsed: ParsedBackup): Promise<RestoreValidation> {
  const formatErrors = await validateParsedBackup(parsed);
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
    await closeStagingDb(staging);
  }
}

export interface SecureRestoreResult {
  ok: boolean;
  message: string;
  safetyBackupUri?: string;
  before?: ProgressionFingerprint;
  after?: ProgressionFingerprint;
  rolledBack?: boolean;
}

async function rollbackTargetFromSafety(
  targetDb: Db,
  safetyManifest: Record<string, unknown>,
  safetyData: Record<string, any[]>,
  beforeFingerprint: ProgressionFingerprint,
): Promise<{ rolledBack: boolean; message?: string }> {
  await importBackupPayload(targetDb, safetyManifest, safetyData);
  const integrity = await runDatabaseIntegrity(targetDb);
  if (!integrity.ok) {
    return {
      rolledBack: false,
      message: integrity.issues.map((i) => i.message).join(' · '),
    };
  }
  const after = await buildProgressionFingerprint(targetDb);
  if (!progressionFingerprintsEqual(beforeFingerprint, after)) {
    return { rolledBack: false, message: 'Empreinte après rollback ≠ état avant restauration' };
  }
  return { rolledBack: true };
}

function fingerprintMismatchDiagnostic(
  expected: ProgressionFingerprint,
  actual: ProgressionFingerprint,
): string {
  const fields: (keyof ProgressionFingerprint)[] = [
    'contentSha256',
    'goldBalance',
    'totalXp',
    'goalCount',
    'pseudo',
  ];
  const diffs = fields.filter((k) => expected[k] !== actual[k]).join(', ');
  return `Empreinte finale ≠ staging (${diffs || 'contenu'})`;
}

/** Restauration sur la base active après validation staging + export de sécurité. */
export async function secureRestoreFromParsed(
  targetDb: Db,
  parsed: ParsedBackup,
): Promise<SecureRestoreResult> {
  const validation = await validateBackupOnStaging(parsed);
  if (!validation.ok || !validation.fingerprint) {
    return { ok: false, message: validation.errors.join(' · ') || 'Sauvegarde invalide' };
  }

  const pendingRead = await readRestoreProtocolDetailed(targetDb);
  if (pendingRead.status === 'corrupt') {
    return {
      ok: false,
      message:
        'Journal de restauration illisible — relancez l’application pour tenter une reprise avant une nouvelle importation.',
    };
  }
  if (pendingRead.status === 'ready') {
    return {
      ok: false,
      message:
        'Une restauration précédente est en cours de reprise — relancez l’application puis réessayez.',
    };
  }

  const before = await buildProgressionFingerprint(targetDb);
  const safetyPayload = await exportBackupPayload(targetDb);
  const safety = await exportBackup(targetDb);
  await writeRestoreProtocol(targetDb, {
    phase: 'importing',
    startedAt: new Date().toISOString(),
    safetyManifest: safetyPayload.manifest,
    safetyData: safetyPayload.data,
  });

  try {
    await importBackupPayload(targetDb, parsed.manifest, parsed.data);
    const integrity = await runDatabaseIntegrity(targetDb);
    const after = await buildProgressionFingerprint(targetDb);

    if (!integrity.ok) {
      const rb = await rollbackTargetFromSafety(
        targetDb,
        safetyPayload.manifest,
        safetyPayload.data,
        before,
      );
      await writeRestoreProtocol(targetDb, rb.rolledBack ? null : {
        phase: 'needs_rollback',
        startedAt: new Date().toISOString(),
        safetyManifest: safetyPayload.manifest,
        safetyData: safetyPayload.data,
        message: rb.message ?? integrity.issues.map((i) => i.message).join(' · '),
      });
      return {
        ok: false,
        rolledBack: rb.rolledBack,
        message: `Restauration annulée — intégrité KO : ${integrity.issues.map((i) => i.message).join(' · ')}`,
        safetyBackupUri: safety.uri,
        before,
        after: await buildProgressionFingerprint(targetDb),
      };
    }

    if (!progressionFingerprintsEqual(validation.fingerprint, after)) {
      const diagnostic = fingerprintMismatchDiagnostic(validation.fingerprint, after);
      const rb = await rollbackTargetFromSafety(
        targetDb,
        safetyPayload.manifest,
        safetyPayload.data,
        before,
      );
      await writeRestoreProtocol(targetDb, rb.rolledBack ? null : {
        phase: 'needs_rollback',
        startedAt: new Date().toISOString(),
        safetyManifest: safetyPayload.manifest,
        safetyData: safetyPayload.data,
        message: rb.message ?? diagnostic,
      });
      return {
        ok: false,
        rolledBack: rb.rolledBack,
        message: `Restauration annulée — ${diagnostic}`,
        safetyBackupUri: safety.uri,
        before,
        after: await buildProgressionFingerprint(targetDb),
      };
    }

    await writeRestoreProtocol(targetDb, null);
    return {
      ok: true,
      message: 'Restauration terminée — progression validée (staging = finale)',
      safetyBackupUri: safety.uri,
      before,
      after,
    };
  } catch (err) {
    try {
      const rb = await rollbackTargetFromSafety(
        targetDb,
        safetyPayload.manifest,
        safetyPayload.data,
        before,
      );
      if (rb.rolledBack) {
        await writeRestoreProtocol(targetDb, null);
      } else {
        await writeRestoreProtocol(targetDb, {
          phase: 'needs_rollback',
          startedAt: new Date().toISOString(),
          safetyManifest: safetyPayload.manifest,
          safetyData: safetyPayload.data,
          message: rb.message ?? (err instanceof Error ? err.message : 'Erreur restauration'),
        });
      }
    } catch {
      await writeRestoreProtocol(targetDb, {
        phase: 'needs_rollback',
        startedAt: new Date().toISOString(),
        safetyManifest: safetyPayload.manifest,
        safetyData: safetyPayload.data,
        message: err instanceof Error ? err.message : 'Erreur restauration',
      });
      throw err;
    }
    throw err;
  }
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
  const formatErrors = await validateParsedBackup(parsed);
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