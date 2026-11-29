import type { Db } from '../../data/db/client';
import type { SqlRunner } from '../../data/db/sqlRunner';
import * as rpgRepo from '../../data/db/repositories/rpgRepo';
import { createId } from '../../utils/id';
import { getBaseRewardRow, realActionBonusLedgerKey } from './realActionRewardService';

type Conn = Db | SqlRunner;

export const compensationLedgerKey = (scope: string, ref: string) => `compensation:${scope}:${ref}`;

export interface CompensationSummary {
  reversedGold: number;
  debtGold: number;
}

/** Débit d'or append-only : récupère le solde disponible, le reste est enregistré comme dette interne. */
export async function compensateGoldAmount(
  tx: Conn,
  amount: number,
  reason: string,
  referenceKey: string,
  createdAt: string,
): Promise<CompensationSummary> {
  if (amount <= 0) return { reversedGold: 0, debtGold: 0 };
  const idem = compensationLedgerKey('wallet', referenceKey);
  const dup = await tx.getFirstAsync<{ id: string }>(
    `SELECT id FROM wallet_ledger WHERE idempotency_key = ?`,
    idem,
  );
  if (dup) return { reversedGold: 0, debtGold: 0 };

  const balance = await rpgRepo.getGoldBalance(tx);
  const take = Math.min(balance, amount);
  let debt = 0;
  if (take > 0) {
    await rpgRepo.spendGold(tx, take, reason, idem, createdAt);
  }
  if (take < amount) {
    debt = amount - take;
    const debtId = createId('gcd');
    await tx.runAsync(
      `INSERT INTO gold_compensation_debt (id, reference_key, amount_owed, reason, created_at)
       VALUES (?, ?, ?, ?, ?)`,
      debtId,
      referenceKey,
      debt,
      reason,
      createdAt,
    );
  }
  return { reversedGold: take, debtGold: debt };
}

async function reverseLedgerKeyIfPositive(
  tx: Conn,
  ledgerKey: string,
  reason: string,
  createdAt: string,
): Promise<CompensationSummary> {
  const row = await tx.getFirstAsync<{ amount: number }>(
    `SELECT amount FROM wallet_ledger WHERE idempotency_key = ? AND resource = 'gold'`,
    ledgerKey,
  );
  const paid = Number(row?.amount ?? 0);
  if (paid <= 0) return { reversedGold: 0, debtGold: 0 };
  return compensateGoldAmount(tx, paid, reason, ledgerKey, createdAt);
}

/** Libère une preuve d'action réelle : retire base, bonus quête liés, annule les claims de preuve. */
export async function compensateAndReleaseEvidence(
  tx: Conn,
  evidenceKey: string,
  reason: string,
  now: Date,
): Promise<CompensationSummary> {
  const at = now.toISOString();
  let reversedGold = 0;
  let debtGold = 0;

  const base = await getBaseRewardRow(tx, evidenceKey);
  if (base) {
    const rev = await reverseLedgerKeyIfPositive(tx, base.ledgerKey, reason, at);
    reversedGold += rev.reversedGold;
    debtGold += rev.debtGold;
    await tx.runAsync(`DELETE FROM real_action_base_rewards WHERE evidence_key = ?`, evidenceKey);
  }

  const claims = await tx.getAllAsync<{ instance_id: string; gold_credited: number }>(
    `SELECT instance_id, gold_credited FROM quest_evidence_claims WHERE evidence_key = ?`,
    evidenceKey,
  );
  for (const c of claims) {
    const bonusKey = realActionBonusLedgerKey(c.instance_id);
    const rev = await reverseLedgerKeyIfPositive(tx, bonusKey, `${reason} — bonus quête`, at);
    reversedGold += rev.reversedGold;
    debtGold += rev.debtGold;
    if (c.gold_credited > 0) {
      await compensateGoldAmount(tx, c.gold_credited, `${reason} — quête`, `${bonusKey}:legacy`, at);
    }
  }
  await tx.runAsync(`DELETE FROM quest_evidence_claims WHERE evidence_key = ?`, evidenceKey);
  await tx.runAsync(`DELETE FROM quest_evidence_allocations WHERE evidence_key = ?`, evidenceKey);

  return { reversedGold, debtGold };
}

/** Annule les récompenses ledger d'une liste de clés (paliers vape/porn, etc.). */
export async function compensateLedgerKeys(
  tx: Conn,
  ledgerKeys: string[],
  reason: string,
  now: Date,
): Promise<CompensationSummary> {
  const at = now.toISOString();
  let reversedGold = 0;
  let debtGold = 0;
  for (const key of ledgerKeys) {
    const rev = await reverseLedgerKeyIfPositive(tx, key, reason, at);
    reversedGold += rev.reversedGold;
    debtGold += rev.debtGold;
  }
  return { reversedGold, debtGold };
}