import type { Db } from '../../data/db/client';
import type { SqlRunner } from '../../data/db/sqlRunner';
import { createId } from '../../utils/id';

type Conn = Db | SqlRunner;

export const debtRepayLedgerKey = (debtId: string, creditKey: string) =>
  `compensation:debt-repay:${debtId}:${creditKey}`;

/** Montant d'or qui peut partir vers les dettes de compensation avant d'augmenter le solde. */
export async function settleGoldDebtsFromCredit(
  tx: Conn,
  grossAmount: number,
  creditKey: string,
  reason: string,
  createdAt: string,
): Promise<{ netCredited: number; debtSettled: number }> {
  if (grossAmount <= 0) return { netCredited: 0, debtSettled: 0 };

  let remaining = grossAmount;
  let debtSettled = 0;
  const debts = await tx.getAllAsync<{ id: string; amount_owed: number }>(
    `SELECT id, amount_owed FROM gold_compensation_debt WHERE amount_owed > 0 ORDER BY created_at ASC`,
  );
  for (const d of debts) {
    if (remaining <= 0) break;
    const repayKey = debtRepayLedgerKey(d.id, creditKey);
    const dup = await tx.getFirstAsync<{ id: string }>(
      `SELECT id FROM wallet_ledger WHERE idempotency_key = ?`,
      repayKey,
    );
    if (dup) continue;
    const pay = Math.min(remaining, Number(d.amount_owed));
    if (pay <= 0) continue;
    await tx.runAsync(
      `INSERT INTO wallet_ledger (id, resource, amount, reason, idempotency_key, created_at)
       VALUES (?, 'gold', 0, ?, ?, ?)`,
      createId('wal'),
      `${reason} — remboursement dette`,
      repayKey,
      createdAt,
    );
    await tx.runAsync(`UPDATE gold_compensation_debt SET amount_owed = amount_owed - ? WHERE id = ?`, pay, d.id);
    debtSettled += pay;
    remaining -= pay;
  }
  return { netCredited: remaining, debtSettled };
}