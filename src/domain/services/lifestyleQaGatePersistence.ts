import AsyncStorage from '@react-native-async-storage/async-storage';
import * as FileSystem from 'expo-file-system/legacy';
import type { Db } from '../../data/db/client';
import { isAndroidInternalQaBuild } from '../../data/db/dbIdentity';
import { secureRestoreFromUri } from './secureRestoreService';
import {
  buildLifestyleMasterpieceSnapshot,
  lifestyleMasterpieceSnapshotsEqual,
  type LifestyleMasterpieceSnapshot,
} from './lifestyleMasterpieceDataSnapshot';
import { VOLUNTARY_RESET_FLAG } from './lifestyleDataResetService';

const EXPORT_URI_KEY = 'lifestyle_qa_gate_last_export_uri';
const STABLE_QA_BACKUP_NAME = 'lifestyle-qa-gate-latest.lqbackup';
const POINTS_SNAPSHOT_KEY = 'lifestyle_qa_gate_points_snapshot';
const DATA_SNAPSHOT_KEY = 'lifestyle_qa_gate_data_snapshot_v1';

let qaGateRestoreInFlight: Promise<{ ok: boolean; message: string }> | null = null;

export async function rememberQaGateExportUri(uri: string): Promise<void> {
  let stored = uri;
  if (isAndroidInternalQaBuild()) {
    const dir = FileSystem.documentDirectory;
    if (dir) {
      const stable = `${dir}${STABLE_QA_BACKUP_NAME}`;
      try {
        await FileSystem.copyAsync({ from: uri, to: stable });
        stored = stable;
      } catch {
        stored = uri;
      }
    }
  }
  await AsyncStorage.setItem(EXPORT_URI_KEY, stored);
}

export async function getQaGateExportUri(): Promise<string | null> {
  return AsyncStorage.getItem(EXPORT_URI_KEY);
}

export async function rememberQaGatePointsSnapshot(points: number): Promise<void> {
  await AsyncStorage.setItem(POINTS_SNAPSHOT_KEY, String(points));
}

export async function getQaGatePointsSnapshot(): Promise<number | null> {
  const raw = await AsyncStorage.getItem(POINTS_SNAPSHOT_KEY);
  if (raw == null) return null;
  const n = Number(raw);
  return Number.isFinite(n) ? n : null;
}

export async function rememberQaGateDataSnapshot(db: Db): Promise<void> {
  const snap = await buildLifestyleMasterpieceSnapshot(db);
  await AsyncStorage.setItem(DATA_SNAPSHOT_KEY, JSON.stringify(snap));
}

export async function getQaGateDataSnapshot(): Promise<LifestyleMasterpieceSnapshot | null> {
  const raw = await AsyncStorage.getItem(DATA_SNAPSHOT_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as LifestyleMasterpieceSnapshot;
  } catch {
    return null;
  }
}

export async function restoreQaGateLastExport(db: Db): Promise<{ ok: boolean; message: string }> {
  if (qaGateRestoreInFlight) {
    return qaGateRestoreInFlight;
  }
  qaGateRestoreInFlight = restoreQaGateLastExportInner(db).finally(() => {
    qaGateRestoreInFlight = null;
  });
  return qaGateRestoreInFlight;
}

async function restoreQaGateLastExportInner(db: Db): Promise<{ ok: boolean; message: string }> {
  const uri = await getQaGateExportUri();
  if (!uri) {
    return { ok: false, message: 'Gate QA : aucune export mémorisée — exportez depuis Paramètres.' };
  }
  const info = await FileSystem.getInfoAsync(uri);
  if (!info.exists) {
    return { ok: false, message: 'Gate QA : fichier export introuvable sur l’appareil.' };
  }
  const expected = await getQaGateDataSnapshot();
  if (!expected) {
    return { ok: false, message: 'Gate QA : snapshot export manquant — réexportez depuis Paramètres.' };
  }
  const result = await secureRestoreFromUri(db, uri);
  if (!result.ok) {
    return result;
  }
  const after = await buildLifestyleMasterpieceSnapshot(db);
  if (!lifestyleMasterpieceSnapshotsEqual(expected, after)) {
    return {
      ok: false,
      message: `Gate QA : snapshot données divergent (points ${after.pointsTotal} vs ${expected.pointsTotal}).`,
    };
  }
  await db.runAsync(`DELETE FROM story_flags WHERE key = ?`, VOLUNTARY_RESET_FLAG);
  return {
    ok: true,
    message: 'Gate QA : restauration conforme (points, succès, profil, compteurs).',
  };
}