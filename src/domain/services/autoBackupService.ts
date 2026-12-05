import * as FileSystem from 'expo-file-system/legacy';
import Constants from 'expo-constants';
import { isAndroidInternalQaBuild, isVisualQaBuild } from '../../data/db/dbIdentity';
import type { Db } from '../../data/db/client';
import { exportBackupPayload } from './backupService';
import { runDatabaseIntegrity } from './databaseIntegrityService';
import { sha256HexUtf8 } from './backupDigest';
import {
  createPhysicalDbSnapshot,
  isPersonalDatabaseFile,
  isPremigrationPhysicalSnapshot,
} from './physicalDbBackupService';
import { parseBackupFile, validateParsedBackup } from './secureRestoreService';

const AUTO_DIR = 'lifequest-autobackups';
const INDEX_FILE = 'index.json';

export type AutoBackupKind = 'daily' | 'weekly' | 'pre_migration';

export interface AutoBackupSlot {
  kind: AutoBackupKind;
  filename: string;
  createdAt: string;
  dataSha256: string;
  validated: boolean;
}

interface AutoBackupIndex {
  slots: AutoBackupSlot[];
}

export class PreMigrationBackupError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'PreMigrationBackupError';
  }
}

function backupsRoot(): string {
  const root = FileSystem.documentDirectory ?? FileSystem.cacheDirectory ?? '';
  return `${root}${AUTO_DIR}/`;
}

function indexUri(): string {
  return `${backupsRoot()}${INDEX_FILE}`;
}

export function isAutoBackupRuntimeEnabled(): boolean {
  if (process.env.JEST_WORKER_ID) return false;
  if (isVisualQaBuild() || isAndroidInternalQaBuild()) return false;
  return true;
}

export function isPreMigrationBackupRequired(db: Db): boolean {
  if (process.env.JEST_WORKER_ID) return false;
  return isPersonalDatabaseFile(db);
}

async function readIndex(): Promise<AutoBackupIndex> {
  try {
    const raw = await FileSystem.readAsStringAsync(indexUri());
    return JSON.parse(raw) as AutoBackupIndex;
  } catch {
    return { slots: [] };
  }
}

async function writeIndex(index: AutoBackupIndex): Promise<void> {
  const dir = backupsRoot();
  await FileSystem.makeDirectoryAsync(dir, { intermediates: true });
  await FileSystem.writeAsStringAsync(indexUri(), JSON.stringify(index, null, 2));
}

function slotLimits(): Record<AutoBackupKind, number> {
  return { daily: 7, weekly: 4, pre_migration: 3 };
}

function isoWeekKey(d: Date): string {
  const day = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
  const dayNum = day.getUTCDay() || 7;
  day.setUTCDate(day.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(day.getUTCFullYear(), 0, 1));
  const week = Math.ceil(((day.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
  return `${day.getUTCFullYear()}-W${week}`;
}

async function persistSlot(
  db: Db,
  kind: AutoBackupKind,
  index: AutoBackupIndex,
  opts?: { allowWhenDailyDisabled?: boolean; filenameSuffix?: string },
): Promise<AutoBackupSlot | null> {
  const runtimeOk = isAutoBackupRuntimeEnabled() || (opts?.allowWhenDailyDisabled && isPreMigrationBackupRequired(db));
  if (!runtimeOk) return null;

  const appVersion = Constants.expoConfig?.version ?? '0.2.0';
  const { manifest, data } = await exportBackupPayload(db, appVersion);
  const dataJson = JSON.stringify(data);
  const digest = await sha256HexUtf8(dataJson);
  const integrity = await runDatabaseIntegrity(db);
  if (!integrity.ok) return null;

  const createdAt = new Date().toISOString();
  const week = isoWeekKey(new Date());
  const stamp = opts?.filenameSuffix ?? createdAt.replace(/[:.]/g, '-');
  const filename =
    kind === 'weekly'
      ? `${kind}-${week}-${stamp}.lqbackup`
      : `${kind}-${stamp}.lqbackup`;
  const uri = `${backupsRoot()}${filename}`;
  const tempUri = `${uri}.part`;

  const JSZip = (await import('jszip')).default;
  const zip = new JSZip();
  zip.file('manifest.json', JSON.stringify({ ...manifest, autoBackupKind: kind }, null, 2));
  zip.file('data.json', dataJson);
  const base64 = await zip.generateAsync({ type: 'base64' });

  await FileSystem.writeAsStringAsync(tempUri, base64, { encoding: FileSystem.EncodingType.Base64 });
  try {
    const reparsed = await parseBackupFile(tempUri);
    const valErrors = await validateParsedBackup(reparsed);
    if (valErrors.length) {
      await FileSystem.deleteAsync(tempUri, { idempotent: true });
      return null;
    }
    await FileSystem.moveAsync({ from: tempUri, to: uri });
  } catch {
    await FileSystem.deleteAsync(tempUri, { idempotent: true });
    return null;
  }

  const slot: AutoBackupSlot = { kind, filename, createdAt, dataSha256: digest, validated: true };
  let slots = [...index.slots, slot];
  const limits = slotLimits();
  for (const k of Object.keys(limits) as AutoBackupKind[]) {
    const ofKind = slots.filter((s) => s.kind === k).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    const cap = limits[k];
    const drop = ofKind.slice(cap);
    for (const d of drop) {
      try {
        await FileSystem.deleteAsync(`${backupsRoot()}${d.filename}`, { idempotent: true });
      } catch {
        /* ignore */
      }
    }
    const keepNames = new Set(ofKind.slice(0, cap).map((s) => s.filename));
    slots = slots.filter((s) => s.kind !== k || keepNames.has(s.filename));
  }
  index.slots = slots.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  await writeIndex(index);
  return slot;
}

/** Sauvegarde opportuniste : max 1/jour si activé. */
export async function runDailyAutoBackupIfDue(db: Db): Promise<AutoBackupSlot | null> {
  if (!isAutoBackupRuntimeEnabled()) return null;
  const index = await readIndex();
  const today = new Date().toISOString().slice(0, 10);
  if (index.slots.some((s) => s.kind === 'daily' && s.createdAt.slice(0, 10) === today)) {
    return null;
  }
  return persistSlot(db, 'daily', index);
}

/** Hebdomadaire opportuniste au bootstrap (1 / semaine ISO). */
export async function runWeeklyAutoBackupIfDue(db: Db): Promise<AutoBackupSlot | null> {
  if (!isAutoBackupRuntimeEnabled()) return null;
  const index = await readIndex();
  const week = isoWeekKey(new Date());
  if (index.slots.some((s) => s.kind === 'weekly' && s.filename.includes(week))) {
    return null;
  }
  return persistSlot(db, 'weekly', index);
}

export async function runPreMigrationAutoBackup(db: Db, versions: number[]): Promise<AutoBackupSlot | null> {
  if (versions.length === 0) return null;
  if (!isPreMigrationBackupRequired(db)) return null;
  const physical = await createPhysicalDbSnapshot(db);
  if (!physical.ok) return null;
  const index = await readIndex();
  const createdAt = physical.createdAt;
  const versionTag = versions.join('-');
  let slot: AutoBackupSlot | null = null;
  try {
    slot = await persistSlot(db, 'pre_migration', index, {
      allowWhenDailyDisabled: true,
      filenameSuffix: `pre-mig-v${versionTag}-${createdAt.replace(/[:.]/g, '-')}`,
    });
  } catch {
    slot = null;
  }
  if (slot) return slot;
  if (!physical.integrityOk) return null;
  const physicalSlot: AutoBackupSlot = {
    kind: 'pre_migration',
    filename: physical.filename,
    createdAt,
    dataSha256: `physical:v${physical.schemaMaxVersion}:${physical.fkOk ? 'fk' : 'fk-warn'}`,
    validated: isPremigrationPhysicalSnapshot(physical.filename),
  };
  const nextIndex = { slots: [...(await readIndex()).slots, physicalSlot] };
  await writeIndex(nextIndex);
  return physicalSlot;
}

export async function runPreMigrationAutoBackupOrThrow(db: Db, versions: number[]): Promise<AutoBackupSlot | null> {
  if (!isPreMigrationBackupRequired(db) || versions.length === 0) return null;
  const slot = await runPreMigrationAutoBackup(db, versions);
  if (!slot) {
    throw new PreMigrationBackupError(
      'Migration bloquée : la sauvegarde automatique pré-migration a échoué. Libérez de l’espace ou exportez manuellement avant de relancer.',
    );
  }
  return slot;
}

export async function listAutoBackups(): Promise<AutoBackupSlot[]> {
  const index = await readIndex();
  return index.slots.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export function autoBackupFileUri(filename: string): string {
  return `${backupsRoot()}${filename}`;
}

/** Reconstruit l’index à partir des fichiers présents (best-effort). */
export async function rebuildAutoBackupIndexFromDisk(): Promise<AutoBackupSlot[]> {
  const dir = backupsRoot();
  let names: string[] = [];
  try {
    names = await FileSystem.readDirectoryAsync(dir);
  } catch {
    return [];
  }
  const slots: AutoBackupSlot[] = [];
  for (const name of names) {
    if (!name.endsWith('.lqbackup')) continue;
    const uri = `${dir}${name}`;
    try {
      const parsed = await parseBackupFile(uri);
      if ((await validateParsedBackup(parsed)).length) continue;
      const kind = (parsed.manifest.autoBackupKind as AutoBackupKind) ?? 'daily';
      slots.push({
        kind,
        filename: name,
        createdAt: String(parsed.manifest.exportedAt ?? new Date().toISOString()),
        dataSha256: parsed.dataSha256,
        validated: true,
      });
    } catch {
      /* skip */
    }
  }
  slots.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  await writeIndex({ slots });
  return slots;
}