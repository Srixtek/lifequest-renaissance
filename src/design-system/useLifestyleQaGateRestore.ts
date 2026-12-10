import { useCallback } from 'react';
import { getDb } from '../data/db/client';
import { restoreQaGateLastExport, getQaGateExportUri } from '../domain/services/lifestyleQaGatePersistence';
import { isLifestyleQaGateRestoreEnabled } from '../config/lifestyleQaGate';
import { useAppStore } from '../state/appStore';
import { useRouter } from 'expo-router';

export type QaGateRestoreOutcome =
  | { ok: true; message: string }
  | { ok: false; message: string };

export function useLifestyleQaGateRestore(fromOnboarding?: boolean) {
  const refresh = useAppStore((s) => s.refresh);
  const router = useRouter();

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
    await refresh();
    if (fromOnboarding) {
      if (result.message.includes('conforme')) {
        await new Promise((resolve) => setTimeout(resolve, 2500));
      }
      router.replace('/(tabs)/camp');
    }
    return result;
  }, [fromOnboarding, refresh, router]);
}