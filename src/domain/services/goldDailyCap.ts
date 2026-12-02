import type { Db } from '../../data/db/client';
import type { SqlRunner } from '../../data/db/sqlRunner';
import { RENEWABLE_GOLD_DAILY_CAP } from '../../data/content/renewableQuestTemplates';

type Conn = Db | SqlRunner;

/**
 * Plafond d'or journalier PARTAGÉ (référence douce) : quêtes renouvelables, trackers vape/porn/alcool abstinence (paliers/records),
 * défis adaptatifs vape/porn, et récompenses de base « action réelle » (wallet).
 * Au-delà de la référence, les montants diminuent progressivement mais une récompense minimale reste possible (V1-06J).
 * Les paliers tracker utilisent skipWalletCredit sur real_action_base_rewards : pas de double compte ledger.
 *
 * Jour civile : **minuit UTC** (`utcDayStart`) — documenté V1-10F ; distinct du jour logique tracker (profil timezone).
 * Le compteur utilise l’or **brut** (lignes `compensation:debt-repay` incluses), pas seulement le net crédité au solde.
 * Les remboursements de dette (repay) ne compensent pas une seconde fois la dette : une seule passe d’absorption.
 */
export const SHARED_DAILY_GOLD_CAP = RENEWABLE_GOLD_DAILY_CAP;

/** Au-delà de ce total gagné (jour UTC), la courbe de diminution s'applique. */
export const SHARED_DAILY_GOLD_SOFT_CAP = SHARED_DAILY_GOLD_CAP;

/** Or minimal versé pour une action éligible au-delà du palier doux (jamais zéro si l'action est valide). */
export const SHARED_DAILY_GOLD_MIN_BEYOND_SOFT = 1;

/** Chute de multiplicateur par tranche de 10 or au-delà du palier doux (plafonnée). */
const BEYOND_DECAY_PER_TEN_GOLD = 0.1;

export function utcDayStart(now: Date = new Date()): string {
  const d = new Date(now);
  d.setUTCHours(0, 0, 0, 0);
  return d.toISOString();
}

export async function getSharedGoldEarnedToday(db: Conn, dayStartIso: string): Promise<number> {
  const r = await db.getFirstAsync<{ s: number }>(
    `SELECT COALESCE(SUM(amount), 0) AS s FROM wallet_ledger
     WHERE resource = 'gold'
       AND (
         idempotency_key LIKE 'renewable:%'
         OR idempotency_key LIKE 'vape:%'
         OR idempotency_key LIKE 'adaptive:vape:%'
         OR idempotency_key LIKE 'porn:%'
         OR idempotency_key LIKE 'adaptive:porn:%'
         OR idempotency_key LIKE 'alcohol:abstinence:%'
         OR idempotency_key LIKE 'real-action:%'
         OR idempotency_key LIKE 'compensation:%'
         OR idempotency_key LIKE 'compensation:debt-repay:%'
       )
       AND idempotency_key NOT LIKE 'compensation:debt-repay:%:restore:%'
       AND created_at >= ?`,
    dayStartIso,
  );
  return Number(r?.s ?? 0);
}

/**
 * Montant réellement accordé pour une récompense nominale `configured`, selon l'or déjà gagné aujourd'hui (jour UTC).
 * Jusqu'au palier doux : paiement intégral (dans la limite du reste avant le palier).
 * Au-delà : diminution progressive + plancher {@link SHARED_DAILY_GOLD_MIN_BEYOND_SOFT}.
 */
export function computeSharedGoldGrant(configured: number, earnedToday: number): number {
  if (configured <= 0) return 0;
  const roomBeforeSoft = SHARED_DAILY_GOLD_SOFT_CAP - earnedToday;
  if (roomBeforeSoft >= configured) return configured;
  if (roomBeforeSoft > 0) return roomBeforeSoft;

  const over = earnedToday - SHARED_DAILY_GOLD_SOFT_CAP;
  const decay = Math.min(0.85, Math.floor(over / 10) * BEYOND_DECAY_PER_TEN_GOLD);
  const diminished = Math.floor(configured * (1 - decay));
  return Math.max(SHARED_DAILY_GOLD_MIN_BEYOND_SOFT, Math.min(configured, diminished));
}

export async function sharedGoldGrantForConfigured(db: Conn, now: Date, configured: number): Promise<number> {
  const earned = await getSharedGoldEarnedToday(db, utcDayStart(now));
  return computeSharedGoldGrant(configured, earned);
}

/** Espace indicatif jusqu'au palier doux (affichage / estimations conservatrices). */
export async function sharedGoldRemainingToday(db: Conn, now: Date = new Date()): Promise<number> {
  const earned = await getSharedGoldEarnedToday(db, utcDayStart(now));
  return Math.max(0, SHARED_DAILY_GOLD_SOFT_CAP - earned);
}

export interface SharedClaimAllocation {
  records: Array<{ minutes: number; gold: number }>;
  paidSteps: Array<{ step: number; gold: number }>;
  zeroGoldSteps: number[];
  granted: number;
}

/** Même ordre que `allocateClaim` (records puis paliers) mais avec la courbe journalière V1-06J. */
export function allocateSharedGoldClaim(
  records: ReadonlyArray<{ minutes: number; gold: number }>,
  stepNumbers: ReadonlyArray<number>,
  stepUnitGold: number,
  earnedToday: number,
): SharedClaimAllocation {
  let simEarned = earnedToday;
  const out: SharedClaimAllocation = { records: [], paidSteps: [], zeroGoldSteps: [], granted: 0 };
  for (const r of records) {
    const gold = computeSharedGoldGrant(r.gold, simEarned);
    if (gold <= 0) continue;
    out.records.push({ minutes: r.minutes, gold });
    out.granted += gold;
    simEarned += gold;
  }
  for (const step of stepNumbers) {
    const gold = computeSharedGoldGrant(stepUnitGold, simEarned);
    if (gold > 0) {
      out.paidSteps.push({ step, gold });
      out.granted += gold;
      simEarned += gold;
    } else {
      out.zeroGoldSteps.push(step);
    }
  }
  return out;
}

export async function sharedGoldEarnedNow(db: Conn, now: Date): Promise<number> {
  return getSharedGoldEarnedToday(db, utcDayStart(now));
}