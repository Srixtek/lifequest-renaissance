/**
 * Politique centralisée des récompenses d'actions réelles (V1-06I-A, complétée en V1-06I-B).
 * Les montants sont configurables ici (équilibrage final : V1-06J). L'activation (date) n'est PAS une constante :
 * elle est persistée en base et versionnée (`realActionPolicyActivation.ts`).
 */

export const REAL_ACTION_POLICY_VERSION = 2;

export type RealActionKind =
  | 'sport_achieved'
  | 'sport_walk_free'
  | 'sport_free'
  | 'proches_call'
  | 'divers_activity'
  | 'screen_session'
  | 'vape_step'
  | 'vape_record'
  | 'porn_step'
  | 'porn_record'
  | 'adaptive_vape_success'
  | 'adaptive_porn_success'
  | 'craving_success'
  | 'alcohol_day_respected'
  | 'alcohol_abstinence_step'
  | 'alcohol_abstinence_record';

/** Or de base par type d'action (hors vape déjà versée via `vape:*`). */
export const REAL_ACTION_BASE_GOLD: Record<RealActionKind, number> = {
  sport_achieved: 6,
  sport_walk_free: 6,
  sport_free: 6,
  proches_call: 4,
  divers_activity: 3,
  screen_session: 4,
  vape_step: 2,
  vape_record: 4,
  porn_step: 2,
  porn_record: 4,
  adaptive_vape_success: 3,
  adaptive_porn_success: 3,
  craving_success: 3,
  alcohol_day_respected: 6,
  alcohol_abstinence_step: 2,
  alcohol_abstinence_record: 4,
};

/** Bonus de quête = multiplier × base réellement obtenue (×2 total = base + 1× base). */
export const QUEST_BONUS_MULTIPLIER = 1;

/**
 * Seuils d'effort pour une séance Sport LIBRE (sans objectif préconfiguré). Chaque mesure est évaluée dans sa propre
 * unité : des répétitions ne sont jamais converties en minutes.
 */
export const FREE_SPORT_THRESHOLDS = {
  durationSec: 10 * 60,
  distanceM: 1000,
  reps: 20,
} as const;

/** Durée minimale d'une session « sans écran » confirmée pour ouvrir droit à la récompense de base. */
export const SCREEN_SESSION_MIN_SEC = 15 * 60;

/** Jours passés pour lesquels une journée sans alcool déclarée peut encore être récompensée. */
export const ALCOHOL_DAY_REWARD_LOOKBACK_DAYS = 7;

export interface FreeSportInput {
  activityId: string;
  durationSec: number | null;
  distanceM: number | null;
  reps: number | null;
}

/** Type de récompense d'une séance libre, ou `null` si l'effort réel est inférieur aux seuils. */
export function freeSportRewardKind(s: FreeSportInput): 'sport_walk_free' | 'sport_free' | null {
  const meets =
    (s.durationSec ?? 0) >= FREE_SPORT_THRESHOLDS.durationSec ||
    (s.distanceM ?? 0) >= FREE_SPORT_THRESHOLDS.distanceM ||
    (s.reps ?? 0) >= FREE_SPORT_THRESHOLDS.reps;
  if (!meets) return null;
  return s.activityId === 'walking' ? 'sport_walk_free' : 'sport_free';
}

export function screenSessionEligible(durationSec: number | null | undefined): boolean {
  return (durationSec ?? 0) >= SCREEN_SESSION_MIN_SEC;
}

export function baseGoldForSource(source: 'sport' | 'proches' | 'divers' | 'screen' | 'alcohol'): number {
  switch (source) {
    case 'sport':
      return REAL_ACTION_BASE_GOLD.sport_achieved;
    case 'proches':
      return REAL_ACTION_BASE_GOLD.proches_call;
    case 'divers':
      return REAL_ACTION_BASE_GOLD.divers_activity;
    case 'screen':
      return REAL_ACTION_BASE_GOLD.screen_session;
    case 'alcohol':
      return REAL_ACTION_BASE_GOLD.alcohol_day_respected;
    default:
      return 0;
  }
}

/** Bonus de quête maximal affichable pour une source (avant connaissance de la preuve réelle). */
export function questBonusCeilingForSource(source: 'sport' | 'proches' | 'divers'): number {
  return Math.max(0, Math.floor(baseGoldForSource(source) * QUEST_BONUS_MULTIPLIER));
}

export interface RealActionGoldBreakdown {
  /** Or nommé avant absorption dette compensation. */
  grossGold: number;
  /** Part absorbée par gold_compensation_debt. */
  debtAbsorbed: number;
  /** Or réellement crédité au portefeuille. */
  netGold: number;
}

export type RealActionNonPaymentReason =
  | 'cap_reached'
  | 'debt_absorbed_only'
  | 'duplicate_proof'
  | 'policy_inactive'
  | 'not_eligible'
  | 'group_already_paid';

export interface RealActionFeedback {
  /** Or net crédité (portefeuille). */
  baseGold: number;
  /** Action éligible mais or non versé car le plafond journalier partagé est atteint (l'action reste enregistrée). */
  capReached?: boolean;
  /** Motif explicite lorsque l'or net est nul. */
  nonPaymentReason?: RealActionNonPaymentReason;
  /** Or nominal avant plafond journalier (si différent du brut versé). */
  nominalGold?: number;
  /** Montant du bonus quête crédité lors de la même opération (rare). */
  questBonusGold?: number;
  /** Détail base : brut / dette / net. */
  baseBreakdown?: RealActionGoldBreakdown;
  /** Détail bonus quête si versé dans la même notification. */
  bonusBreakdown?: RealActionGoldBreakdown;
  /** Points motivation (produit Lifestyle uniquement). */
  lifestylePoints?: number;
}

/**
 * Confirmation courte après une action (« Marche enregistrée · +6 or »). Montant = or réellement crédité.
 * Plafond atteint : l'action est tout de même enregistrée, information concise.
 */
export function formatRealActionToast(actionLabel: string, fb: RealActionFeedback | null | undefined): string | null {
  if (!fb) return null;
  if (fb.baseGold > 0) {
    const parts = [`${actionLabel} · +${fb.baseGold} or`];
    if (fb.questBonusGold && fb.questBonusGold > 0) {
      parts.push(`Quête accomplie · Bonus ×2 : +${fb.questBonusGold} or`);
    }
    return parts.join(' — ');
  }
  if (fb.capReached) return `${actionLabel} · plafond d'or du jour atteint`;
  return null;
}

export function formatQuestBonusToast(bonusGold: number): string {
  return bonusGold > 0 ? `Quête accomplie · Bonus ×2 : +${bonusGold} or` : 'Quête accomplie · aucun bonus d\'or';
}

/** Toast / bandeau après réclamation quête renouvelable (net reçu, indication dette si absorbée). */
export function formatRenewableClaimMessage(
  netGold: number,
  opts?: { debtSettled?: number; dailyBonus?: boolean },
): string {
  const debt = opts?.debtSettled ?? 0;
  const debtHint = debt > 0 ? ` (${debt} or absorbé pour la dette)` : '';
  if (opts?.dailyBonus) {
    if (netGold > 0) return `${formatQuestBonusToast(netGold)}${debtHint}`;
    if (debt > 0) return `Quête accomplie · aucun bonus d'or${debtHint}`;
    return formatQuestBonusToast(0);
  }
  if (netGold > 0) return `+${netGold} or — bravo !${debtHint}`;
  if (debt > 0) return `Quête terminée : 0 or crédité${debtHint}.`;
  return 'Quête terminée (plafond journalier atteint).';
}
