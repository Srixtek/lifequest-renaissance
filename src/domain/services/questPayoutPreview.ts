import type { Db } from '../../data/db/client';
import { LIFESTYLE_PRODUCT } from '../../config/lifestyleProduct';
import type { SqlRunner } from '../../data/db/sqlRunner';
import { baseGoldForSource, QUEST_BONUS_MULTIPLIER } from './realActionRewardPolicy';
import { isLegacyQuestAcceptance } from './realActionPolicyActivation';
import { getBaseRewardRow } from './realActionRewardService';
import { computeSharedGoldGrant, getSharedGoldEarnedToday, sharedGoldGrantForConfigured, utcDayStart } from './goldDailyCap';

type Conn = Db | SqlRunner;
type Source = 'sport' | 'proches' | 'divers' | 'screen' | 'alcohol';

/**
 * Montants AFFICHÉS sur les cartes de missions : ils reprennent exactement les règles de paiement
 * (`creditRealActionBase` / `creditQuestBonus` / réclamations hebdomadaires), plafond journalier partagé inclus.
 */
export interface QuestPayoutPreview {
  /** Mission acceptée avant l'activation : récompense du modèle versée à la réclamation, pas de ×2. */
  legacy: boolean;
  /** Or de base attendu pour l'action (déjà versé quand `baseEarned`). */
  baseGold: number;
  baseEarned: boolean;
  /** Bonus de quête ×2 = or de base réellement obtenu, plafonné. */
  bonusGold: number;
  /** Total que le joueur verra arriver (action restante + bonus, ou récompense du modèle pour une mission historique). */
  totalGold: number;
}

export async function previewSingleEvidenceQuest(
  tx: Conn,
  input: {
    source: Source;
    legacyRewardGold: number;
    acceptedAt: string | null;
    evidenceKey: string | null;
    now: Date;
  },
): Promise<QuestPayoutPreview> {
  if (input.acceptedAt && (await isLegacyQuestAcceptance(tx, input.acceptedAt))) {
    const total = await sharedGoldGrantForConfigured(tx, input.now, input.legacyRewardGold);
    return { legacy: true, baseGold: 0, baseEarned: false, bonusGold: total, totalGold: total };
  }
  if (input.evidenceKey) {
    const row = await getBaseRewardRow(tx, input.evidenceKey);
    const base = row?.baseGold ?? 0;
    const bonusNominal = Math.floor(base * QUEST_BONUS_MULTIPLIER);
    const earned = await getSharedGoldEarnedToday(tx, utcDayStart(input.now));
    const bonus = Math.max(0, computeSharedGoldGrant(base + bonusNominal, Math.max(0, earned - base)) - base);
    return { legacy: false, baseGold: base, baseEarned: true, bonusGold: bonus, totalGold: bonus };
  }
  const nominal = baseGoldForSource(input.source);
  const base = await sharedGoldGrantForConfigured(tx, input.now, nominal);
  const bonusNominal = Math.floor(base * QUEST_BONUS_MULTIPLIER);
  const earned = await getSharedGoldEarnedToday(tx, utcDayStart(input.now));
  const bonus = Math.max(0, computeSharedGoldGrant(base + bonusNominal, Math.max(0, earned - base)) - base);
  return { legacy: false, baseGold: base, baseEarned: false, bonusGold: bonus, totalGold: base + bonus };
}

export async function previewWeeklyQuest(
  tx: Conn,
  input: {
    source: Source;
    steps: number;
    legacyRewardGold: number;
    acceptedAt: string | null;
    evidenceKeys: string[];
    now: Date;
  },
): Promise<QuestPayoutPreview> {
  if (input.acceptedAt && (await isLegacyQuestAcceptance(tx, input.acceptedAt))) {
    const total = await sharedGoldGrantForConfigured(tx, input.now, input.legacyRewardGold);
    return { legacy: true, baseGold: 0, baseEarned: false, bonusGold: total, totalGold: total };
  }
  let bonus = 0;
  const known = input.evidenceKeys.slice(0, input.steps);
  for (const k of known) {
    const row = await getBaseRewardRow(tx, k);
    bonus += Math.floor((row?.baseGold ?? 0) * QUEST_BONUS_MULTIPLIER);
  }
  const missing = Math.max(0, input.steps - known.length);
  bonus += missing * Math.floor(baseGoldForSource(input.source) * QUEST_BONUS_MULTIPLIER);
  const base = baseGoldForSource(input.source);
  return {
    legacy: false,
    baseGold: base,
    baseEarned: missing === 0,
    bonusGold: await sharedGoldGrantForConfigured(tx, input.now, bonus),
    totalGold: await sharedGoldGrantForConfigured(tx, input.now, bonus),
  };
}

function formatDailyPayoutLineLifestyle(p: QuestPayoutPreview): string {
  if (p.legacy) return p.totalGold > 0 ? `+${p.totalGold} pts` : 'Plafond points du jour atteint';
  if (p.baseEarned) return p.bonusGold > 0 ? `Bonus mission +${p.bonusGold} pts` : 'Plafond points du jour atteint';
  if (p.totalGold <= 0) return 'Plafond points du jour atteint';
  return `Action +${p.baseGold} pts · bonus +${p.bonusGold} pts`;
}

/** Ligne compacte pour une carte de mission du jour. */
export function formatDailyPayoutLine(p: QuestPayoutPreview): string {
  if (LIFESTYLE_PRODUCT) return formatDailyPayoutLineLifestyle(p);
  if (p.legacy) return p.totalGold > 0 ? `+${p.totalGold} or` : 'Plafond d\'or du jour atteint';
  if (p.baseEarned) return p.bonusGold > 0 ? `Bonus quête +${p.bonusGold} or` : 'Plafond d\'or du jour atteint';
  if (p.totalGold <= 0) return 'Plafond d\'or du jour atteint';
  return `Action +${p.baseGold} or · bonus quête +${p.bonusGold} or`;
}

function formatWeeklyPayoutLineLifestyle(p: QuestPayoutPreview): string {
  if (p.totalGold <= 0) return 'Plafond points du jour atteint';
  if (p.legacy) return `+${p.totalGold} pts`;
  return p.baseEarned
    ? `Bonus mission +${p.bonusGold} pts`
    : `Chaque action +${p.baseGold} pts · bonus jusqu'à +${p.bonusGold} pts`;
}

/** Ligne compacte pour une mission de la semaine. */
export function formatWeeklyPayoutLine(p: QuestPayoutPreview): string {
  if (LIFESTYLE_PRODUCT) return formatWeeklyPayoutLineLifestyle(p);
  if (p.totalGold <= 0) return 'Plafond d\'or du jour atteint';
  if (p.legacy) return `+${p.totalGold} or`;
  return p.baseEarned ? `Bonus quête +${p.bonusGold} or` : `Chaque action +${p.baseGold} or · bonus quête jusqu'à +${p.bonusGold} or`;
}

export function formatQuestClaimResultMessage(credited: number, capReached: boolean): string {
  if (LIFESTYLE_PRODUCT) {
    return credited > 0
      ? `+${credited} pts crédités.`
      : capReached
        ? 'Terminée : plafond points du jour atteint.'
        : 'Terminée.';
  }
  return credited > 0 ? `+${credited} or crédités.` : capReached ? 'Terminée : plafond d\'or du jour.' : 'Terminée.';
}
