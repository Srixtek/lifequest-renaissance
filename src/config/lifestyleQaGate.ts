import { isAndroidInternalQaBuild } from '../data/db/dbIdentity';

/** Autorise restauration .lqbackup sur internalqa (gate M0/M7 émulateur uniquement). */
export function isLifestyleQaGateRestoreEnabled(): boolean {
  return isAndroidInternalQaBuild() && process.env.EXPO_PUBLIC_LIFESTYLE_QA_RESTORE === '1';
}

/** Évite le redirect camp root layout pendant l’affichage gate conforme (smoke). */
let onboardingGateRestoreHold = false;

export function setOnboardingGateRestoreHold(active: boolean): void {
  onboardingGateRestoreHold = active;
}

export function isOnboardingGateRestoreHold(): boolean {
  return onboardingGateRestoreHold;
}