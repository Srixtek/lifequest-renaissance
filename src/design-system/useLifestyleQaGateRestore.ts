import { useCallback } from 'react';
import { getDb } from '../data/db/client';
import { restoreQaGateLastExport, getQaGateExportUri } from '../domain/services/lifestyleQaGatePersistence';
import { isLifestyleQaGateRestoreEnabled } from '../config/lifestyleQaGate';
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

/** Après succès UI onboarding — refresh, délai smoke, puis camp. */
export async function finishQaGateRestoreFromOnboarding(
  message: string,
  refresh: () => Promise<void>,
  router: { replace: (href: string) => void },
): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve, 600));
  await refresh();
  if (message.includes('conforme')) {
    await new Promise((resolve) => setTimeout(resolve, 3200));
    router.replace('/(tabs)/camp');
  }
}