import { isAndroidInternalQaBuild } from '../data/db/dbIdentity';

/** Autorise restauration .lqbackup sur internalqa (gate M0/M7 émulateur uniquement). */
export function isLifestyleQaGateRestoreEnabled(): boolean {
  return isAndroidInternalQaBuild() && process.env.EXPO_PUBLIC_LIFESTYLE_QA_RESTORE === '1';
}