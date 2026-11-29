import type { Db } from '../../data/db/client';
import type { SqlRunner } from '../../data/db/sqlRunner';
import { createId } from '../../utils/id';
import * as rpgRepo from '../../data/db/repositories/rpgRepo';
import {
  REAL_ACTION_BASE_GOLD,
  QUEST_BONUS_MULTIPLIER,
  type RealActionFeedback,
  type RealActionKind,
  baseGoldForSource,
  policyActiveForTimestamp,
} from './realActionRewardPolicy';
import { sharedGoldRemainingToday } from './goldDailyCap';

type Conn = Db | SqlRunner;

export const realActionBaseLedgerKey = (evidenceKey: string) => `real-action:base:${evidenceKey}`;
export const realActionBonusLedgerKey = (instanceId: string) => `real-action:bonus:${instanceId}`;

export interface BaseRewardInput {
  evidenceKey: string;
  evidenceGroup: string;
  source: 'sport' | 'proches' | 'divers' | 'screen' | 'vape' | 'adaptive' | 'alcohol';
  actionKind: RealActionKind;
  occurredAt: string;
  /** Si l'or a déjà été versé ailleurs (paliers vape), ne pas recréditer le wallet. */
  skipWalletCredit?: boolean;
  existingGold?: number;
}

export async function getBaseRewardRow(db: Conn, evidenceKey: string): Promise<{ baseGold: number; ledgerKey: string } | null> {
  const row = await db.getFirstAsync<{ base_gold: number; ledger_key: string }>(
    `SELECT base_gold, ledger_key FROM real_action_base_rewards WHERE evidence_key = ?`,
    evidenceKey,
  );
  if (!row) return null;
  return { baseGold: Number(row.base_gold), ledgerKey: String(row.ledger_key) };
}

export async function hasBaseReward(db: Conn, evidenceKey: string): Promise<boolean> {
  const r = await db.getFirstAsync<{ c: number }>(
    `SELECT COUNT(*) AS c FROM real_action_base_rewards WHERE evidence_key = ?`,
    evidenceKey,
  );
  return Number(r?.c ?? 0) > 0;
}

/** Récompense de base idempotente pour une preuve d'action réelle. */
export async function creditRealActionBase(tx: Conn, input: BaseRewardInput, now: Date): Promise<RealActionFeedback | null> {
  if (!policyActiveForTimestamp(input.occurredAt)) return null;
  if (await hasBaseReward(tx, input.evidenceKey)) return null;

  const configured = input.existingGold ?? REAL_ACTION_BASE_GOLD[input.actionKind];
  if (configured <= 0 && !input.skipWalletCredit) return null;

  const remaining = await sharedGoldRemainingToday(tx, now);
  const grant = input.skipWalletCredit ? configured : Math.min(configured, remaining);
  const ledgerKey = realActionBaseLedgerKey(input.evidenceKey);
  const at = now.toISOString();

  if (!input.skipWalletCredit && grant > 0) {
    const ins = await rpgRepo.addGold(tx, grant, `Action réelle — ${input.actionKind}`, ledgerKey, at);
    if (ins === 'duplicate') return null;
  }

  const recordedGold = input.skipWalletCredit ? configured : grant;
  await tx.runAsync(
    `INSERT INTO real_action_base_rewards
       (id, evidence_key, evidence_group, source, action_kind, base_gold, ledger_key, occurred_at, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    createId('rab'),
    input.evidenceKey,
    input.evidenceGroup,
    input.source,
    input.actionKind,
    recordedGold,
    ledgerKey,
    input.occurredAt,
    at,
  );

  return recordedGold > 0 ? { baseGold: recordedGold } : null;
}

/** Bonus de quête (×2) : une fois par instance, montant = base enregistrée × multiplicateur. */
export async function creditQuestBonus(
  tx: Conn,
  opts: {
    instanceId: string;
    evidenceKey: string;
    source: 'sport' | 'proches' | 'divers';
    questTitle: string;
    now: Date;
  },
): Promise<number> {
  const row = await getBaseRewardRow(tx, opts.evidenceKey);
  const base = row?.baseGold ?? baseGoldForSource(opts.source);
  const bonus = Math.max(0, Math.floor(base * QUEST_BONUS_MULTIPLIER));
  if (bonus <= 0) return 0;

  const remaining = await sharedGoldRemainingToday(tx, opts.now);
  const grant = Math.min(bonus, remaining);
  if (grant <= 0) return 0;

  const key = realActionBonusLedgerKey(opts.instanceId);
  const ins = await rpgRepo.addGold(
    tx,
    grant,
    `Bonus quête — ${opts.questTitle}`,
    key,
    opts.now.toISOString(),
  );
  return ins === 'inserted' ? grant : 0;
}

export async function sumQuestBonusForEvidenceKeys(
  tx: Conn,
  items: Array<{ evidenceKey: string; source: 'sport' | 'proches' | 'divers' }>,
  now: Date,
): Promise<number> {
  let total = 0;
  for (const it of items) {
    const row = await getBaseRewardRow(tx, it.evidenceKey);
    const base = row?.baseGold ?? baseGoldForSource(it.source);
    total += Math.max(0, Math.floor(base * QUEST_BONUS_MULTIPLIER));
  }
  const remaining = await sharedGoldRemainingToday(tx, now);
  return Math.min(total, remaining);
}