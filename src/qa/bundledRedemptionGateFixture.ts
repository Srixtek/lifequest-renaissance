import { Asset } from 'expo-asset';
import * as FileSystem from 'expo-file-system/legacy';
import type { Db } from '../data/db/client';
import { isAndroidInternalQaBuild } from '../data/db/dbIdentity';
import { isLifestyleQaGateRestoreEnabled } from '../config/lifestyleQaGate';
import { secureRestoreFromUri } from '../domain/services/secureRestoreService';
import * as profileRepo from '../data/db/repositories/profileRepo';

export const REDEMPTION_FIXTURE_PSEUDO = 'Fixture90j';

export function shouldBootstrapRedemptionFixture(): boolean {
  return (
    isAndroidInternalQaBuild() &&
    isLifestyleQaGateRestoreEnabled() &&
    process.env.EXPO_PUBLIC_LIFESTYLE_QA_REDEMPTION_FIXTURE === '1'
  );
}

async function resolveBundledFixtureUri(): Promise<string> {
  const asset = Asset.fromModule(require('../../qa/fixtures/lifestyle-redemption-gate.lqbackup'));
  await asset.downloadAsync();
  const src = asset.localUri ?? asset.uri;
  if (!src) throw new Error('Fixture 90j : asset introuvable.');
  const dir = FileSystem.documentDirectory;
  if (!dir) return src;
  const dest = `${dir}lifestyle-redemption-gate-bundled.lqbackup`;
  try {
    await FileSystem.copyAsync({ from: src, to: dest });
    return dest;
  } catch {
    return src;
  }
}

/** Restaure la grille 90j au premier boot internalqa (CI smoke / gate). */
export async function ensureBundledRedemptionFixture(db: Db): Promise<boolean> {
  if (!shouldBootstrapRedemptionFixture()) return false;
  const profile = await profileRepo.getProfile(db);
  if (profile?.pseudo === REDEMPTION_FIXTURE_PSEUDO) return true;
  const uri = await resolveBundledFixtureUri();
  const result = await secureRestoreFromUri(db, uri);
  if (!result.ok) {
    throw new Error(result.message ?? 'Fixture 90j : restauration échouée.');
  }
  const after = await profileRepo.getProfile(db);
  if (after?.pseudo !== REDEMPTION_FIXTURE_PSEUDO) {
    throw new Error('Fixture 90j : pseudo attendu introuvable après restore.');
  }
  return true;
}