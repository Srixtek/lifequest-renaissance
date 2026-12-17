import { Asset } from 'expo-asset';
import * as FileSystem from 'expo-file-system/legacy';
import type { Db } from '../data/db/client';
import { isAndroidInternalQaBuild } from '../data/db/dbIdentity';
import { isLifestyleQaGateRestoreEnabled } from '../config/lifestyleQaGate';
import { secureRestoreFromUri } from '../domain/services/secureRestoreService';
import * as profileRepo from '../data/db/repositories/profileRepo';
import {
  loadHomeLayout,
  normalizeHomeLayout,
  saveHomeLayout,
} from '../domain/services/lifestyleHomeLayoutService';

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

async function restoreBundledFixtureInner(db: Db): Promise<void> {
  const uri = await resolveBundledFixtureUri();
  const result = await secureRestoreFromUri(db, uri);
  if (!result.ok) {
    throw new Error(result.message ?? 'Fixture 90j : restauration échouée.');
  }
  const after = await profileRepo.getProfile(db);
  if (after?.pseudo !== REDEMPTION_FIXTURE_PSEUDO) {
    throw new Error('Fixture 90j : pseudo attendu introuvable après restore.');
  }
  await ensureRedemptionAccueilMissionsVisible(db);
}

/** La fixture 90j peut masquer « Missions » sur l’accueil ; smoke Phase E exige le bloc visible. */
async function ensureRedemptionAccueilMissionsVisible(db: Db): Promise<void> {
  const layout = await loadHomeLayout(db);
  if (!layout.hiddenSections.includes('missions')) return;
  const hidden = layout.hiddenSections.filter((id) => id !== 'missions');
  await saveHomeLayout(db, normalizeHomeLayout({ ...layout, hiddenSections: hidden }));
}

/**
 * Restaure la grille 90j au premier boot internalqa (install fraîche uniquement).
 * Ne remplace pas une base existante (smoke upgrade U1 : points préservés).
 */
export async function ensureBundledRedemptionFixture(db: Db): Promise<boolean> {
  if (!shouldBootstrapRedemptionFixture()) return false;
  const profile = await profileRepo.getProfile(db);
  if (profile?.pseudo === REDEMPTION_FIXTURE_PSEUDO) return true;
  if (profile && profile.pseudo !== REDEMPTION_FIXTURE_PSEUDO) {
    return false;
  }
  await restoreBundledFixtureInner(db);
  return true;
}

/** Smoke post-upgrade : charge la fixture 90j après GOAL U1 validé. */
export async function restoreBundledRedemptionFixtureForced(db: Db): Promise<boolean> {
  if (!shouldBootstrapRedemptionFixture()) return false;
  const profile = await profileRepo.getProfile(db);
  if (profile?.pseudo !== REDEMPTION_FIXTURE_PSEUDO) {
    await restoreBundledFixtureInner(db);
  } else {
    await ensureRedemptionAccueilMissionsVisible(db);
  }
  return true;
}