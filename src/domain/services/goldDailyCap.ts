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
 * Jour civile : **minuit UTC** (`utcDayStart` / `utcDayEnd`) — documenté V1-10F ; distinct du jour logique tracker (profil timezone).
 * Le compteur utilise l’or **brut** (lignes `compensation:debt-repay` pour un crédit éligible, une seule fois), pas le net seul ni les annulations.
 * Les remboursements de dette (repay) ne compensent pas une seconde fois la dette : une seule passe d’absorption.
 */
export const SHARED_DAILY_GOLD_CAP = RENEWABLE_GOLD_DAILY_CAP;

/** Au-delà de ce total gagné (jour UTC), la courbe de diminution s'applique. */
export const SHARED_DAILY_GOLD_SOFT_CAP = SHARED_DAILY_GOLD_CAP;

/** Or minimal versé pour une action éligible au-delà du palier doux (jamais zéro si l'action est valide). */
export const SHARED_DAILY_GOLD_MIN_BEYOND_SOFT = 1;

/**
 * Borne dure journalière (or brut compté pour le plafond) — V1-11F.
 * Hypothèse retenue après compare simulateur : courbe progressive B puis plafond absolu.
 * Les actions restent enregistrables à 0 or au-delà.
 */
export const SHARED_DAILY_GOLD_ABSOLUTE_MAX = 72;

/** Chute de multiplicateur par tranche de 10 or au-delà du palier doux (plafonnée). */
const BEYOND_DECAY_PER_TEN_GOLD = 0.1;

const DEBT_REPAY_PREFIX = 'compensation:debt-repay:';

export function utcDayStart(now: Date = new Date()): string {
  const d = new Date(now);
  d.setUTCHours(0, 0, 0, 0);
  return d.toISOString();
}

/** Fin exclusive du jour civile UTC contenant `dayStartIso`. */
export function utcDayEnd(dayStartIso: string): string {
  const d = new Date(dayStartIso);
  d.setUTCDate(d.getUTCDate() + 1);
  return d.toISOString();
}

export function isSharedCapEarnLedgerKey(idempotencyKey: string): boolean {
  return (
    idempotencyKey.startsWith('renewable:') ||
    idempotencyKey.startsWith('vape:') ||
    idempotencyKey.startsWith('adaptive:vape:') ||
    idempotencyKey.startsWith('porn:') ||
    idempotencyKey.startsWith('adaptive:porn:') ||
    idempotencyKey.startsWith('alcohol:abstinence:') ||
    idempotencyKey.startsWith('real-action:')
  );
}

function creditKeyFromDebtRepayLedgerKey(idempotencyKey: string): string | null {
  if (!idempotencyKey.startsWith(DEBT_REPAY_PREFIX) || idempotencyKey.includes(':restore:')) return null;
  const rest = idempotencyKey.slice(DEBT_REPAY_PREFIX.length);
  const split = rest.indexOf(':');
  if (split < 0) return null;
  return rest.slice(split + 1);
}

/**
 * Or brut compté pour le plafond partagé aujourd'hui (jour UTC `[dayStart, dayEnd)`).
 * Inclut net versé + part dette absorbée une fois par crédit éligible ; exclut dépenses, annulations compensation,
 * forge/seed et écritures hors préfixes éligibles.
 */
export async function getSharedGoldEarnedToday(db: Conn, dayStartIso: string): Promise<number> {
  const dayEndIso = utcDayEnd(dayStartIso);
  const rows = await db.getAllAsync<{ idempotency_key: string; amount: number }>(
    `SELECT idempotency_key, amount FROM wallet_ledger
     WHERE resource = 'gold'
       AND created_at >= ?
       AND created_at < ?`,
    dayStartIso,
    dayEndIso,
  );
  let sum = 0;
  for (const row of rows) {
    const key = row.idempotency_key;
    const amount = Number(row.amount);
    if (amount <= 0) continue;
    if (key.startsWith(DEBT_REPAY_PREFIX)) {
      const creditKey = creditKeyFromDebtRepayLedgerKey(key);
      if (creditKey && isSharedCapEarnLedgerKey(creditKey)) sum += amount;
      continue;
    }
    if (isSharedCapEarnLedgerKey(key)) sum += amount;
  }
  return sum;
}

/**
 * Montant réellement accordé pour une récompense nominale `configured`, selon l'or déjà gagné aujourd'hui (jour UTC).
 * Jusqu'au palier doux : paiement intégral (dans la limite du reste avant le palier).
 * Au-delà : diminution progressive + plancher {@link SHARED_DAILY_GOLD_MIN_BEYOND_SOFT}.
 */
function computeProgressiveSharedGrant(configured: number, earnedToday: number): number {
  const roomBeforeSoft = SHARED_DAILY_GOLD_SOFT_CAP - earnedToday;
  if (roomBeforeSoft >= configured) return configured;
  if (roomBeforeSoft > 0) return roomBeforeSoft;

  const over = earnedToday - SHARED_DAILY_GOLD_SOFT_CAP;
  const decay = Math.min(0.85, Math.floor(over / 10) * BEYOND_DECAY_PER_TEN_GOLD);
  const diminished = Math.floor(configured * (1 - decay));
  return Math.max(SHARED_DAILY_GOLD_MIN_BEYOND_SOFT, Math.min(configured, diminished));
}

export function computeSharedGoldGrant(configured: number, earnedToday: number): number {
  if (configured <= 0) return 0;
  if (earnedToday >= SHARED_DAILY_GOLD_ABSOLUTE_MAX) return 0;
  const progressive = computeProgressiveSharedGrant(configured, earnedToday);
  const roomAbsolute = SHARED_DAILY_GOLD_ABSOLUTE_MAX - earnedToday;
  return Math.min(progressive, roomAbsolute);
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
export type StepUnitGold = number | ((step: number) => number);

export function allocateSharedGoldClaim(
  records: ReadonlyArray<{ minutes: number; gold: number }>,
  stepNumbers: ReadonlyArray<number>,
  stepUnitGold: StepUnitGold,
  earnedToday: number,
): SharedClaimAllocation {
  let simEarned = earnedToday;
  const out: SharedClaimAllocation = { records: [], paidSteps: [], zeroGoldSteps: [], granted: 0 };
  const unitForStep = (step: number) =>
    typeof stepUnitGold === 'function' ? stepUnitGold(step) : stepUnitGold;
  for (const r of records) {
    const gold = computeSharedGoldGrant(r.gold, simEarned);
    if (gold <= 0) continue;
    out.records.push({ minutes: r.minutes, gold });
    out.granted += gold;
    simEarned += gold;
  }
  for (const step of stepNumbers) {
    const nominal = unitForStep(step);
    const gold = computeSharedGoldGrant(nominal, simEarned);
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