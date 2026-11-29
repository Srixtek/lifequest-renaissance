/**
 * Politique centralisée des récompenses d'actions réelles (V1-06I-A).
 * Les montants sont illustratifs / configurables (V1-06J).
 */

export const REAL_ACTION_POLICY_VERSION = 1;

/** Aucune récompense de base rétroactive avant cette date (production). */
export const REAL_ACTION_POLICY_ACTIVATED_AT = '2026-03-01T00:00:00.000Z';

let policyActivatedAtOverride: string | null = null;

/** Tests Jest : fixe la borne d'activation sans toucher la constante prod. */
export function __setPolicyActivatedAtForTests(iso: string | null): void {
  policyActivatedAtOverride = iso;
}

function policyActivationBound(): string {
  return policyActivatedAtOverride ?? REAL_ACTION_POLICY_ACTIVATED_AT;
}

export type RealActionKind =
  | 'sport_achieved'
  | 'sport_walk_free'
  | 'proches_call'
  | 'divers_activity'
  | 'screen_session'
  | 'vape_step'
  | 'vape_record'
  | 'adaptive_vape_success'
  | 'craving_success'
  | 'alcohol_day_respected';

/** Or de base par type d'action (hors vape déjà versée via `vape:*`). */
export const REAL_ACTION_BASE_GOLD: Record<RealActionKind, number> = {
  sport_achieved: 6,
  sport_walk_free: 6,
  proches_call: 6,
  divers_activity: 6,
  screen_session: 6,
  vape_step: 2,
  vape_record: 4,
  adaptive_vape_success: 3,
  craving_success: 3,
  alcohol_day_respected: 6,
};

/** Bonus de quête = multiplier × base (×2 total = base + 1× base). */
export const QUEST_BONUS_MULTIPLIER = 1;

const WEEKLY_WALK_MIN_DURATION_SEC = 10 * 60;

export function policyActiveForTimestamp(iso: string): boolean {
  return iso >= policyActivationBound();
}

/** Missions acceptées avant l'activation conservent le paiement intégral à la réclamation. */
export function legacyQuestPayout(acceptedAt: string | null | undefined): boolean {
  if (!acceptedAt) return true;
  return acceptedAt < policyActivationBound();
}

export function walkingFreeEligible(durationSec: number | null | undefined): boolean {
  return (durationSec ?? 0) >= WEEKLY_WALK_MIN_DURATION_SEC;
}

export function baseGoldForSource(source: 'sport' | 'proches' | 'divers'): number {
  switch (source) {
    case 'sport':
      return REAL_ACTION_BASE_GOLD.sport_achieved;
    case 'proches':
      return REAL_ACTION_BASE_GOLD.proches_call;
    case 'divers':
      return REAL_ACTION_BASE_GOLD.divers_activity;
    default:
      return 0;
  }
}

export interface RealActionFeedback {
  baseGold: number;
  /** Montant du bonus quête crédité lors de la même opération (rare). */
  questBonusGold?: number;
}

export function formatRealActionToast(actionLabel: string, fb: RealActionFeedback | null | undefined): string | null {
  if (!fb || fb.baseGold <= 0) return null;
  const parts = [`${actionLabel} · +${fb.baseGold} or`];
  if (fb.questBonusGold && fb.questBonusGold > 0) {
    parts.push(`Quête accomplie · Bonus ×2 : +${fb.questBonusGold} or`);
  }
  return parts.join(' — ');
}

export function formatQuestBonusToast(bonusGold: number): string {
  return bonusGold > 0 ? `Quête accomplie · Bonus ×2 : +${bonusGold} or` : 'Quête accomplie (plafond journalier atteint).';
}