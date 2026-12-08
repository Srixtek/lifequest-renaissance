import type { Db } from '../../data/db/client';
import type { SqlRunner } from '../../data/db/sqlRunner';
import * as rpgRepo from '../../data/db/repositories/rpgRepo';
import { createId } from '../../utils/id';
import { restoreDebtRepaymentsForCredit, sumDebtRepayForCredit } from './goldCompensationDebtService';
import { getBaseRewardRow, realActionBonusLedgerKey } from './realActionRewardService';
import { QUEST_BONUS_MULTIPLIER } from './realActionRewardPolicy';
import { renewableRewardKey } from './renewableQuestService';
import { compensateLifestylePointsByLedgerSuffix, compensateLifestylePointsForEvidence } from './lifestylePointsService';
import { LIFESTYLE_PRODUCT } from '../../config/lifestyleProduct';
import * as lifestylePointsRepo from '../../data/db/repositories/lifestylePointsRepo';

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
  } else {
    await tx.runAsync(
      `INSERT INTO wallet_ledger (id, resource, amount, reason, idempotency_key, created_at)
       VALUES (?, 'gold', 0, ?, ?, ?)`,
      createId('wal'),
      `${reason} (compensation solde nul)`,
      idem,
      createdAt,
    );
  }
  if (take < amount) {
    debt = amount - take;
    const debtDup = await tx.getFirstAsync<{ id: string }>(
      `SELECT id FROM gold_compensation_debt WHERE reference_key = ?`,
      referenceKey,
    );
    if (!debtDup) {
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
  const debtRepaid = await sumDebtRepayForCredit(tx, ledgerKey);
  if (paid <= 0 && debtRepaid <= 0) return { reversedGold: 0, debtGold: 0 };
  let reversedGold = 0;
  let debtGold = 0;
  if (debtRepaid > 0) {
    await restoreDebtRepaymentsForCredit(tx, ledgerKey, createdAt);
  }
  if (paid > 0) {
    const rev = await compensateGoldAmount(tx, paid, reason, ledgerKey, createdAt);
    reversedGold += rev.reversedGold;
    debtGold += rev.debtGold;
  }
  return { reversedGold, debtGold };
}

async function insertCompensationTrace(
  tx: Conn,
  row: {
    evidenceKey: string;
    instanceId: string;
    scope: string;
    grossGold: number;
    walletReversed: number;
    debtGold: number;
    referenceKey: string;
    createdAt: string;
  },
): Promise<void> {
  const dup = await tx.getFirstAsync<{ id: string }>(
    `SELECT id FROM economy_compensation_traces WHERE reference_key = ?`,
    row.referenceKey,
  );
  if (dup) return;
  await tx.runAsync(
    `INSERT INTO economy_compensation_traces
       (id, evidence_key, instance_id, scope, gross_gold, wallet_reversed, debt_gold, reference_key, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    createId('ect'),
    row.evidenceKey,
    row.instanceId,
    row.scope,
    row.grossGold,
    row.walletReversed,
    row.debtGold,
    row.referenceKey,
    row.createdAt,
  );
}

/** Parts figées au paiement hebdo : répartition proportionnelle au bonus nominal (base ×2), reste sur la dernière preuve. */
export async function computeFrozenWeeklyShares(
  tx: Conn,
  items: Array<{ evidenceKey: string }>,
  payout: number,
): Promise<Map<string, number>> {
  const out = new Map<string, number>();
  if (payout <= 0 || items.length === 0) return out;
  const weights: Array<{ key: string; weight: number }> = [];
  let totalWeight = 0;
  for (const it of items) {
    const row = await getBaseRewardRow(tx, it.evidenceKey);
    const nominal = Math.max(0, Math.floor((row?.baseGold ?? 0) * QUEST_BONUS_MULTIPLIER));
    const weight = nominal > 0 ? nominal : 1;
    weights.push({ key: it.evidenceKey, weight });
    totalWeight += weight;
  }
  if (totalWeight <= 0) totalWeight = weights.length;
  let allocated = 0;
  for (let i = 0; i < weights.length; i += 1) {
    const { key, weight } = weights[i]!;
    const share =
      i === weights.length - 1 ? Math.max(0, payout - allocated) : Math.floor((payout * weight) / totalWeight);
    out.set(key, Math.max(0, share));
    allocated += share;
  }
  return out;
}

/** Figee les parts hebdo avant la première compensation si elles étaient NULL (legacy). */
async function ensureFrozenWeeklyShares(
  tx: Conn,
  instanceId: string,
  paid: number,
): Promise<void> {
  if (paid <= 0) return;
  const rows = await tx.getAllAsync<{ evidence_key: string; weekly_bonus_share: number | null }>(
    `SELECT evidence_key, weekly_bonus_share FROM quest_evidence_allocations WHERE instance_id = ? ORDER BY evidence_key`,
    instanceId,
  );
  if (rows.length === 0) return;
  if (rows.every((r) => r.weekly_bonus_share != null)) return;

  const alreadyGross = Number(
    (
      await tx.getFirstAsync<{ s: number }>(
        `SELECT COALESCE(SUM(gross_gold), 0) AS s FROM economy_compensation_traces
         WHERE instance_id = ? AND scope = 'weekly_partial'`,
        instanceId,
      )
    )?.s ?? 0,
  );
  const compensableTotal = Math.max(0, paid - alreadyGross);
  const frozenSum = rows.reduce((s, r) => s + (r.weekly_bonus_share != null ? Number(r.weekly_bonus_share) : 0), 0);
  const poolForUnset = Math.max(0, compensableTotal - frozenSum);

  const unset = rows.filter((r) => r.weekly_bonus_share == null);
  if (unset.length === 0) return;

  const items = unset.map((r) => ({ evidenceKey: r.evidence_key }));
  const shares = await computeFrozenWeeklyShares(tx, items, poolForUnset);
  for (const row of unset) {
    const share = shares.get(row.evidence_key) ?? 0;
    await tx.runAsync(
      `UPDATE quest_evidence_allocations SET weekly_bonus_share = ? WHERE evidence_key = ? AND instance_id = ?`,
      share,
      row.evidence_key,
      instanceId,
    );
  }
}

async function legacyWeeklyShare(
  tx: Conn,
  evidenceKey: string,
  instanceId: string,
  paid: number,
): Promise<number> {
  if (paid <= 0) return 0;
  const rows = await tx.getAllAsync<{ evidence_key: string }>(
    `SELECT evidence_key FROM quest_evidence_allocations WHERE instance_id = ? ORDER BY evidence_key`,
    instanceId,
  );
  if (rows.length === 0) return 0;
  const items = rows.map((r) => ({ evidenceKey: r.evidence_key }));
  const shares = await computeFrozenWeeklyShares(tx, items, paid);
  const share = shares.get(evidenceKey) ?? 0;
  return Math.max(0, Math.min(share, paid));
}

async function compensateWeeklyAllocationPartial(
  tx: Conn,
  evidenceKey: string,
  instanceId: string,
  reason: string,
  createdAt: string,
): Promise<CompensationSummary> {
  const weeklyKey = `real-action:bonus:weekly:${instanceId}`;
  const paidRow = await tx.getFirstAsync<{ amount: number }>(
    `SELECT amount FROM wallet_ledger WHERE idempotency_key = ? AND resource = 'gold'`,
    weeklyKey,
  );
  const paidNet = Number(paidRow?.amount ?? 0);
  const debtPaid = await sumDebtRepayForCredit(tx, weeklyKey);
  const paid = paidNet + debtPaid;
  if (paid <= 0) return { reversedGold: 0, debtGold: 0 };

  await ensureFrozenWeeklyShares(tx, instanceId, paid);
  const frozen = await tx.getFirstAsync<{ weekly_bonus_share: number | null }>(
    `SELECT weekly_bonus_share FROM quest_evidence_allocations WHERE evidence_key = ? AND instance_id = ?`,
    evidenceKey,
    instanceId,
  );
  let share: number;
  if (frozen?.weekly_bonus_share != null) {
    share = Math.max(0, Math.min(Number(frozen.weekly_bonus_share), paid));
  } else {
    share = await legacyWeeklyShare(tx, evidenceKey, instanceId, paid);
  }
  if (share <= 0) return { reversedGold: 0, debtGold: 0 };
  const alreadyGross = Number(
    (
      await tx.getFirstAsync<{ s: number }>(
        `SELECT COALESCE(SUM(gross_gold), 0) AS s FROM economy_compensation_traces
         WHERE instance_id = ? AND scope = 'weekly_partial'`,
        instanceId,
      )
    )?.s ?? 0,
  );
  const headroom = Math.max(0, paid - alreadyGross);
  share = Math.min(share, headroom);
  if (share <= 0) return { reversedGold: 0, debtGold: 0 };
  const ref = compensationLedgerKey('weekly-partial', `${weeklyKey}:${evidenceKey}`);
  const rev = await compensateGoldAmount(tx, share, `${reason} — bonus mission hebdo (preuve partielle)`, ref, createdAt);
  await insertCompensationTrace(tx, {
    evidenceKey,
    instanceId,
    scope: 'weekly_partial',
    grossGold: share,
    walletReversed: rev.reversedGold,
    debtGold: rev.debtGold,
    referenceKey: ref,
    createdAt,
  });
  return rev;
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

  const weeklyAllocs = await tx.getAllAsync<{ instance_id: string }>(
    `SELECT DISTINCT instance_id FROM quest_evidence_allocations WHERE evidence_key = ?`,
    evidenceKey,
  );
  for (const a of weeklyAllocs) {
    const rev = await compensateWeeklyAllocationPartial(tx, evidenceKey, a.instance_id, reason, at);
    reversedGold += rev.reversedGold;
    debtGold += rev.debtGold;
  }
  await tx.runAsync(`DELETE FROM quest_evidence_allocations WHERE evidence_key = ?`, evidenceKey);

  if (LIFESTYLE_PRODUCT) {
    await compensateLifestylePointsForEvidence(tx, evidenceKey, reason, at);
  }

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
    if (LIFESTYLE_PRODUCT) {
      const bonusIdem = `lifestyle-points:${realActionBonusLedgerKey(c.instance_id)}`;
      const credited = await lifestylePointsRepo.sumForIdempotencyKey(tx, bonusIdem);
      if (credited > 0) {
        await compensateLifestylePointsByLedgerSuffix(
          tx,
          realActionBonusLedgerKey(c.instance_id),
          evidenceKey,
          `${reason} — bonus mission`,
          at,
          credited,
          'compensation',
        );
      }
    }
    const rev = await reverseLedgerKeyIfPositive(tx, bonusKey, `${reason} — bonus quête`, at);
    reversedGold += rev.reversedGold;
    debtGold += rev.debtGold;
    if (c.gold_credited > 0 && rev.reversedGold === 0 && rev.debtGold === 0) {
      const renewRev = await reverseLedgerKeyIfPositive(
        tx,
        renewableRewardKey(c.instance_id),
        `${reason} — quête historique`,
        at,
      );
      reversedGold += renewRev.reversedGold;
      debtGold += renewRev.debtGold;
      if (renewRev.reversedGold === 0 && renewRev.debtGold === 0) {
        const leg = await compensateGoldAmount(
          tx,
          c.gold_credited,
          `${reason} — quête`,
          `quest-legacy:${c.instance_id}:${evidenceKey}`,
          at,
        );
        reversedGold += leg.reversedGold;
        debtGold += leg.debtGold;
      }
    }
  }
  await tx.runAsync(`DELETE FROM quest_evidence_claims WHERE evidence_key = ?`, evidenceKey);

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