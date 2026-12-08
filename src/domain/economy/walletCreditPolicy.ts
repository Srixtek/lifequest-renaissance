import type { Db } from '../../data/db/client';
import type { SqlRunner } from '../../data/db/sqlRunner';
import { LIFESTYLE_PRODUCT } from '../../config/lifestyleProduct';
import * as rpgRepo from '../../data/db/repositories/rpgRepo';

type Conn = Db | SqlRunner;

export type LifestyleGoldCreditResult =
  | rpgRepo.GoldCreditResult
  | { readonly status: 'lifestyle_suppressed' };

export function lifestyleSuppressesNewWalletCredits(): boolean {
  return LIFESTYLE_PRODUCT;
}

/** Crédit or réservé aux activités réelles — bloqué en produit Lifestyle. */
export async function creditGoldFromLifestyleActivity(
  db: Conn,
  amount: number,
  reason: string,
  idempotencyKey: string,
  createdAt?: string,
): Promise<LifestyleGoldCreditResult> {
  if (LIFESTYLE_PRODUCT) {
    return { status: 'lifestyle_suppressed' };
  }
  return rpgRepo.creditGold(db, amount, reason, idempotencyKey, createdAt);
}

export function creditInserted(
  r: LifestyleGoldCreditResult,
): r is Extract<rpgRepo.GoldCreditResult, { status: 'inserted' }> {
  return r.status === 'inserted';
}