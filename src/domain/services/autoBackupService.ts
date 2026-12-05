import * as FileSystem from 'expo-file-system/legacy';
import Constants from 'expo-constants';
import { isAndroidInternalQaBuild, isVisualQaBuild } from '../../data/db/dbIdentity';
import type { Db } from '../../data/db/client';
import { exportBackupPayload } from './backupService';
import { runDatabaseIntegrity } from './databaseIntegrityService';
import { sha256HexUtf8 } from './backupDigest';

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

async function readIndex(): Promise<AutoBackupIndex> {
  if (!isAutoBackupRuntimeEnabled()) return { slots: [] };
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
): Promise<AutoBackupSlot | null> {
  const appVersion = Constants.expoConfig?.version ?? '0.2.0';
  const { manifest, data } = await exportBackupPayload(db, appVersion);
  const dataJson = JSON.stringify(data);
  const digest = await sha256HexUtf8(dataJson);
  const integrity = await runDatabaseIntegrity(db);
  if (!integrity.ok) return null;

  const createdAt = new Date().toISOString();
  const week = isoWeekKey(new Date());
  const filename =
    kind === 'weekly'
      ? `${kind}-${week}-${createdAt.replace(/[:.]/g, '-')}.lqbackup`
      : `${kind}-${createdAt.replace(/[:.]/g, '-')}.lqbackup`;
  const uri = `${backupsRoot()}${filename}`;

  const JSZip = (await import('jszip')).default;
  const zip = new JSZip();
  zip.file('manifest.json', JSON.stringify({ ...manifest, autoBackupKind: kind }, null, 2));
  zip.file('data.json', dataJson);
  const base64 = await zip.generateAsync({ type: 'base64' });
  await FileSystem.writeAsStringAsync(uri, base64, { encoding: FileSystem.EncodingType.Base64 });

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
  if (!isAutoBackupRuntimeEnabled() || versions.length === 0) return null;
  const index = await readIndex();
  return persistSlot(db, 'pre_migration', index);
}

export async function listAutoBackups(): Promise<AutoBackupSlot[]> {
  const index = await readIndex();
  return index.slots.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export function autoBackupFileUri(filename: string): string {
  return `${backupsRoot()}${filename}`;
}