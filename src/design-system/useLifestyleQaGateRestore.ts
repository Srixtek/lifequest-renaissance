import { useCallback } from 'react';
import { getDb } from '../data/db/client';
import { restoreQaGateLastExport, getQaGateExportUri } from '../domain/services/lifestyleQaGatePersistence';
import {
  isLifestyleQaGateRestoreEnabled,
  setOnboardingGateRestoreHold,
  setQaGateRestoreDeepLinkActive,
} from '../config/lifestyleQaGate';
import { isAndroidInternalQaBuild } from '../data/db/dbIdentity';
import * as profileRepo from '../data/db/repositories/profileRepo';
import { useAppStore } from '../state/appStore';

export type QaGateRestoreOutcome =
  | { ok: true; message: string }
  | { ok: false; message: string };

export function useLifestyleQaGateRestore(fromOnboarding?: boolean) {
  const refresh = useAppStore((s) => s.refresh);

  return useCallback(async (): Promise<QaGateRestoreOutcome> => {
    if (!isLifestyleQaGateRestoreEnabled()) {
      return { ok: false, message: 'Gate QA : restauration indisponible sur ce build.' };
    }
    const uri = await getQaGateExportUri();
    if (!uri) {
      return { ok: false, message: 'Gate QA : aucune export mémorisée — exportez depuis Paramètres.' };
    }
    const db = await getDb();
    const result = await restoreQaGateLastExport(db);
    if (!result.ok) {
      return result;
    }
    if (fromOnboarding) {
      return result;
    }
    await refresh();
    return result;
  }, [fromOnboarding, refresh]);
}

/** Rafraîchit le store jusqu’à profil restauré (évite refresh() no-op après invalidation séquence). */
export async function refreshProfileAfterGateRestore(refresh: () => Promise<void>): Promise<void> {
  for (let attempt = 0; attempt < 10; attempt++) {
    await refresh();
    if (useAppStore.getState().profile?.onboardingDone) return;
    await new Promise((resolve) => setTimeout(resolve, 200));
  }
  const db = await getDb();
  const profile = await profileRepo.getProfile(db);
  if (!profile?.onboardingDone) {
    throw new Error('Gate QA : profil restauré sans onboardingDone — navigation camp refusée.');
  }
  await refresh();
}

/** Après succès UI onboarding — refresh, délai smoke, puis camp. */
export async function finishQaGateRestoreFromOnboarding(
  message: string,
  refresh: () => Promise<void>,
  router: { replace: (href: string) => void },
): Promise<void> {
  setOnboardingGateRestoreHold(true);
  try {
    await new Promise((resolve) => setTimeout(resolve, 900));
    if (message.includes('conforme')) {
      const holdMs = isAndroidInternalQaBuild() ? 28000 : 3200;
      await new Promise((resolve) => setTimeout(resolve, holdMs));
    }
    await refreshProfileAfterGateRestore(refresh);
    if (message.includes('conforme')) {
      setQaGateRestoreDeepLinkActive(false);
      router.replace('/(tabs)/camp');
    }
  } finally {
    setOnboardingGateRestoreHold(false);
  }
}