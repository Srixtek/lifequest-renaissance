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

/** Deep link M0 — garde onboarding si les query params Expo arrivent en retard. */
let qaGateRestoreDeepLinkActive = false;

export function setQaGateRestoreDeepLinkActive(active: boolean): void {
  qaGateRestoreDeepLinkActive = active;
}

export function isQaGateRestoreDeepLinkActive(): boolean {
  return qaGateRestoreDeepLinkActive;
}

/** Deep link M0 journal — corps de note si les query params Expo arrivent en retard. */
let qaJournalCommitBody: string | null = null;

export function stashQaJournalCommitBody(body: string): void {
  if (!isLifestyleQaGateRestoreEnabled()) return;
  const t = body.trim().replace(/,+$/g, '');
  qaJournalCommitBody = t.length ? t : null;
}

export function peekQaJournalCommitBody(): string | null {
  return qaJournalCommitBody;
}

export function takeQaJournalCommitBody(): string | null {
  const v = qaJournalCommitBody;
  qaJournalCommitBody = null;
  return v;
}

/** Corps de note seed GOAL U1 (smoke upgrade) — présence en base = gate M0 journal satisfaite. */
export const QA_U1_JOURNAL_SEED_BODY = 'UpgradeU1seed';