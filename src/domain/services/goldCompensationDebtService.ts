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
       VALUES (?, 'gold', ?, ?, ?, ?)`,
      createId('wal'),
      pay,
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

export async function sumDebtRepayForCredit(tx: Conn, creditKey: string): Promise<number> {
  const row = await tx.getFirstAsync<{ s: number }>(
    `SELECT COALESCE(SUM(amount), 0) AS s FROM wallet_ledger
     WHERE resource = 'gold' AND idempotency_key LIKE ?`,
    `compensation:debt-repay:%:${creditKey}`,
  );
  return Number(row?.s ?? 0);
}

/** Annulation d'un crédit : rétablit les dettes remboursées par ce crédit (ledger append-only conservé). */
export async function restoreDebtRepaymentsForCredit(
  tx: Conn,
  creditKey: string,
  createdAt: string,
): Promise<number> {
  const rows = await tx.getAllAsync<{ idempotency_key: string; amount: number }>(
    `SELECT idempotency_key, amount FROM wallet_ledger
     WHERE resource = 'gold' AND idempotency_key LIKE ?`,
    `compensation:debt-repay:%:${creditKey}`,
  );
  let restored = 0;
  for (const row of rows) {
    const pay = Number(row.amount);
    if (pay <= 0) continue;
    const prefix = 'compensation:debt-repay:';
    const rest = row.idempotency_key.slice(prefix.length);
    const colon = rest.indexOf(':');
    if (colon < 0) continue;
    const debtId = rest.slice(0, colon);
    await tx.runAsync(`UPDATE gold_compensation_debt SET amount_owed = amount_owed + ? WHERE id = ?`, pay, debtId);
    const undoKey = `${row.idempotency_key}:restore:${createdAt}`;
    const dup = await tx.getFirstAsync<{ id: string }>(
      `SELECT id FROM wallet_ledger WHERE idempotency_key = ?`,
      undoKey,
    );
    if (!dup) {
      await tx.runAsync(
        `INSERT INTO wallet_ledger (id, resource, amount, reason, idempotency_key, created_at)
         VALUES (?, 'gold', ?, ?, ?, ?)`,
        createId('wal'),
        -pay,
        `Annulation remboursement dette (${creditKey})`,
        undoKey,
        createdAt,
      );
    }
    restored += pay;
  }
  return restored;
}