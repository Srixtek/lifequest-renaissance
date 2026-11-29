import type { Db } from '../../data/db/client';
import type { SqlRunner } from '../../data/db/sqlRunner';
import { RENEWABLE_GOLD_DAILY_CAP } from '../../data/content/renewableQuestTemplates';

type Conn = Db | SqlRunner;

/**
 * Plafond d'or journalier PARTAGÉ : quêtes renouvelables, trackers vape/porn (paliers/records),
 * défis adaptatifs vape/porn, et récompenses de base « action réelle » (wallet).
 * Les paliers tracker utilisent skipWalletCredit sur real_action_base_rewards : pas de double compte ledger.
 */
export const SHARED_DAILY_GOLD_CAP = RENEWABLE_GOLD_DAILY_CAP;

export function utcDayStart(now: Date = new Date()): string {
  const d = new Date(now);
  d.setUTCHours(0, 0, 0, 0);
  return d.toISOString();
}

export async function getSharedGoldEarnedToday(db: Conn, dayStartIso: string): Promise<number> {
  const r = await db.getFirstAsync<{ s: number }>(
    `SELECT COALESCE(SUM(amount), 0) AS s FROM wallet_ledger
     WHERE resource = 'gold' AND amount > 0
       AND (
         idempotency_key LIKE 'renewable:%'
         OR idempotency_key LIKE 'vape:%'
         OR idempotency_key LIKE 'adaptive:vape:%'
         OR idempotency_key LIKE 'porn:%'
         OR idempotency_key LIKE 'adaptive:porn:%'
         OR idempotency_key LIKE 'real-action:%'
       )
       AND created_at >= ?`,
    dayStartIso,
  );
  return Number(r?.s ?? 0);
}

export async function sharedGoldRemainingToday(db: Conn, now: Date = new Date()): Promise<number> {
  const earned = await getSharedGoldEarnedToday(db, utcDayStart(now));
  return Math.max(0, SHARED_DAILY_GOLD_CAP - earned);
}
