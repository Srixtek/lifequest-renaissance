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
  type HomeSectionId,
  type LifestyleHomeLayout,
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

const BUNDLED_FIXTURE_RESTORE_TIMEOUT_MS = 600_000;

let bundledRestoreChain: Promise<unknown> = Promise.resolve();

/** Évite les restores SQLite concurrents (smoke re-trigger deep link). */
async function withSerializedBundledRestore<T>(fn: () => Promise<T>): Promise<T> {
  const run = bundledRestoreChain.then(() => fn());
  bundledRestoreChain = run.then(
    () => undefined,
    () => undefined,
  );
  return run;
}

/** Précharge les dashboards SQLite lents (smoke habits?category=proches|divers). */
async function warmRedemptionSlowTrackers(db: Db): Promise<void> {
  const withTimeout = async (fn: () => Promise<unknown>): Promise<void> => {
    await Promise.race([
      fn(),
      new Promise<void>((resolve) => {
        setTimeout(resolve, 45_000);
      }),
    ]);
  };
  const { getProchesDashboard } = await import('../domain/services/prochesTrackerService');
  const { getDiversDashboard } = await import('../domain/services/diversTrackerService');
  await withTimeout(() => getProchesDashboard(db));
  await withTimeout(() => getDiversDashboard(db));
}

async function restoreBundledFixtureInner(db: Db): Promise<void> {
  const uri = await resolveBundledFixtureUri();
  const result = await Promise.race([
    secureRestoreFromUri(db, uri),
    new Promise<never>((_, reject) => {
      setTimeout(
        () => reject(new Error('Fixture 90j : restauration expirée (timeout).')),
        BUNDLED_FIXTURE_RESTORE_TIMEOUT_MS,
      );
    }),
  ]);
  if (!result.ok) {
    throw new Error(result.message ?? 'Fixture 90j : restauration échouée.');
  }
  const after = await profileRepo.getProfile(db);
  if (after?.pseudo !== REDEMPTION_FIXTURE_PSEUDO) {
    throw new Error('Fixture 90j : pseudo attendu introuvable après restore.');
  }
  await ensureRedemptionAccueilMissionsVisible(db);
  await warmRedemptionSlowTrackers(db);
}

/**
 * La fixture / restore gate M0 peuvent masquer ou repousser « Missions » ;
 * smoke Phase E exige le bloc en tête d’accueil.
 */
export async function ensureRedemptionAccueilMissionsVisible(
  db: Db,
  opts?: { force?: boolean },
): Promise<LifestyleHomeLayout> {
  const layout = await loadHomeLayout(db);
  const hidden = layout.hiddenSections.filter((id) => id !== 'missions');
  const sectionOrder: HomeSectionId[] = [
    'missions',
    ...layout.sectionOrder.filter((id): id is HomeSectionId => id !== 'missions'),
  ];
  const next = normalizeHomeLayout({ ...layout, hiddenSections: hidden, sectionOrder });
  const missionsOk =
    !next.hiddenSections.includes('missions') &&
    next.sectionOrder.includes('missions') &&
    next.sectionOrder[0] === 'missions';
  if (missionsOk && !opts?.force) return layout;
  await saveHomeLayout(db, next);
  return next;
}

/**
 * Restaure la grille 90j au premier boot internalqa (install fraîche uniquement).
 * Ne remplace pas une base existante (smoke upgrade U1 : points préservés).
 */
export async function ensureBundledRedemptionFixture(db: Db): Promise<boolean> {
  if (!shouldBootstrapRedemptionFixture()) return false;
  const profile = await profileRepo.getProfile(db);
  if (profile?.pseudo === REDEMPTION_FIXTURE_PSEUDO) {
    await ensureRedemptionAccueilMissionsVisible(db);
    return true;
  }
  if (profile && profile.pseudo !== REDEMPTION_FIXTURE_PSEUDO) {
    return false;
  }
  await restoreBundledFixtureInner(db);
  return true;
}

/** Smoke post-upgrade : charge la fixture 90j après GOAL U1 validé. */
export async function restoreBundledRedemptionFixtureForced(db: Db): Promise<boolean> {
  if (!shouldBootstrapRedemptionFixture()) return false;
  await withSerializedBundledRestore(async () => {
    const profile = await profileRepo.getProfile(db);
    if (profile?.pseudo !== REDEMPTION_FIXTURE_PSEUDO) {
      await restoreBundledFixtureInner(db);
    } else {
      await ensureRedemptionAccueilMissionsVisible(db, { force: true });
    }
  });
  return true;
}

/** Smoke Phase E (post gate M0) : réaligne la DB sur la fixture 90j pour les missions quotidiennes. */
export async function restoreBundledRedemptionFixtureForPhaseE(db: Db): Promise<void> {
  if (!shouldBootstrapRedemptionFixture()) {
    throw new Error('Redemption fixture désactivée sur ce build.');
  }
  await withSerializedBundledRestore(async () => {
    const profile = await profileRepo.getProfile(db);
    // Post M0 le pseudo est déjà Fixture90j : inutile de refaire un restore SQLite complet.
    if (profile?.pseudo === REDEMPTION_FIXTURE_PSEUDO) {
      await ensureRedemptionAccueilMissionsVisible(db, { force: true });
      await warmRedemptionSlowTrackers(db);
    } else {
      await restoreBundledFixtureInner(db);
    }
    const { getDailyQuestBlock } = await import('../domain/services/dailyQuestService');
    await Promise.race([
      getDailyQuestBlock(db),
      new Promise<void>((resolve) => {
        setTimeout(resolve, 45_000);
      }),
    ]);
  });
}