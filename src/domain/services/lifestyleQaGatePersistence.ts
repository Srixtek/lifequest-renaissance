import AsyncStorage from '@react-native-async-storage/async-storage';
import type { Db } from '../../data/db/client';
import { secureRestoreFromUri } from './secureRestoreService';
import {
  buildLifestyleMasterpieceSnapshot,
  lifestyleMasterpieceSnapshotsEqual,
  type LifestyleMasterpieceSnapshot,
} from './lifestyleMasterpieceDataSnapshot';

const EXPORT_URI_KEY = 'lifestyle_qa_gate_last_export_uri';
const POINTS_SNAPSHOT_KEY = 'lifestyle_qa_gate_points_snapshot';
const DATA_SNAPSHOT_KEY = 'lifestyle_qa_gate_data_snapshot_v1';

export async function rememberQaGateExportUri(uri: string): Promise<void> {
  await AsyncStorage.setItem(EXPORT_URI_KEY, uri);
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
  const uri = await getQaGateExportUri();
  if (!uri) {
    return { ok: false, message: 'Aucune export mémorisée pour le gate QA.' };
  }
  const expected = await getQaGateDataSnapshot();
  const result = await secureRestoreFromUri(db, uri);
  if (!result.ok) {
    return result;
  }
  if (expected) {
    const after = await buildLifestyleMasterpieceSnapshot(db);
    if (!lifestyleMasterpieceSnapshotsEqual(expected, after)) {
      return {
        ok: false,
        message: `Gate QA : snapshot données divergent (points ${after.pointsTotal} vs ${expected.pointsTotal}).`,
      };
    }
    return {
      ok: true,
      message: 'Gate QA : restauration conforme (points, succès, profil, compteurs).',
    };
  }
  return result;
}