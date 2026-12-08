import type { Db } from '../../data/db/client';
import type { SqlRunner } from '../../data/db/sqlRunner';
import { createId } from '../../utils/id';
import * as rpgRepo from '../../data/db/repositories/rpgRepo';
import {
  REAL_ACTION_BASE_GOLD,
  QUEST_BONUS_MULTIPLIER,
  type RealActionFeedback,
  type RealActionGoldBreakdown,
  type RealActionKind,
} from './realActionRewardPolicy';
import { policyVersionAt } from './realActionPolicyActivation';
import { computeSharedGoldGrant, getSharedGoldEarnedToday, sharedGoldGrantForConfigured, utcDayStart } from './goldDailyCap';
import { LIFESTYLE_PRODUCT } from '../../config/lifestyleProduct';
import { creditGoldFromLifestyleActivity, creditInserted } from '../economy/walletCreditPolicy';
import { creditLifestylePointsForAction, creditLifestyleQuestBonus } from './lifestylePointsService';
import { requestLifestylePointsSync } from './lifestylePointsUiSync';

type Conn = Db | SqlRunner;

export const realActionBaseLedgerKey = (evidenceKey: string) => `real-action:base:${evidenceKey}`;
export const realActionBonusLedgerKey = (instanceId: string) => `real-action:bonus:${instanceId}`;

export interface BaseRewardInput {
  evidenceKey: string;
  evidenceGroup: string;
  source: 'sport' | 'proches' | 'divers' | 'screen' | 'vape' | 'porn' | 'adaptive' | 'alcohol' | 'alcohol_abstinence';
  actionKind: RealActionKind;
  occurredAt: string;
  /** Si l'or a déjà été versé ailleurs (paliers vape, récompense adaptative), ne pas recréditer le wallet. */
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

/** Une ligne existe (y compris à 0 or : action éligible enregistrée alors que le plafond était atteint). */
export async function hasBaseReward(db: Conn, evidenceKey: string): Promise<boolean> {
  const r = await db.getFirstAsync<{ c: number }>(
    `SELECT COUNT(*) AS c FROM real_action_base_rewards WHERE evidence_key = ?`,
    evidenceKey,
  );
  return Number(r?.c ?? 0) > 0;
}

/** Or de base réellement versé (> 0) : seul cas où la preuve est figée économiquement. */
export async function hasPaidBaseReward(db: Conn, evidenceKey: string): Promise<boolean> {
  const r = await db.getFirstAsync<{ c: number }>(
    `SELECT COUNT(*) AS c FROM real_action_base_rewards WHERE evidence_key = ? AND base_gold > 0`,
    evidenceKey,
  );
  return Number(r?.c ?? 0) > 0;
}

/** Une récompense de base (> 0) a déjà été versée pour ce groupe de preuves (ex. même activité Divers le même jour). */
export async function groupHasPaidBaseReward(db: Conn, evidenceGroup: string): Promise<boolean> {
  const r = await db.getFirstAsync<{ c: number }>(
    `SELECT COUNT(*) AS c FROM real_action_base_rewards WHERE evidence_group = ? AND base_gold > 0`,
    evidenceGroup,
  );
  return Number(r?.c ?? 0) > 0;
}

/**
 * Récompense de base idempotente pour une preuve d'action réelle.
 * - Avant l'activation de la politique : aucune récompense (jamais rétroactif).
 * - Plafond journalier atteint : l'action reste valide ; une ligne à 0 or est conservée pour l'audit sans verrouiller
 *   la preuve (annulable, et créditée si elle est rejouée alors que le plafond le permet).
 */
export async function creditRealActionBase(tx: Conn, input: BaseRewardInput, now: Date): Promise<RealActionFeedback | null> {
  if (LIFESTYLE_PRODUCT) {
    input = { ...input, skipWalletCredit: true };
  }
  const version = await policyVersionAt(tx, input.occurredAt);
  if (version == null) return null;

  const existing = await getBaseRewardRow(tx, input.evidenceKey);
  if (existing) {
    if (existing.baseGold > 0) return null;
    return input.skipWalletCredit
      ? null
      : { baseGold: 0, capReached: true, nonPaymentReason: 'cap_reached' };
  }

  const configured = input.existingGold ?? REAL_ACTION_BASE_GOLD[input.actionKind];
  if (configured <= 0 && !input.skipWalletCredit) return null;

  const skip = !!input.skipWalletCredit;
  const groupPaid = !skip && configured > 0 ? await groupHasPaidBaseReward(tx, input.evidenceGroup) : false;
  let grant = skip
    ? configured
    : groupPaid
      ? 0
      : await sharedGoldGrantForConfigured(tx, now, configured);
  if (LIFESTYLE_PRODUCT) {
    grant = 0;
  }
  const auditBase = LIFESTYLE_PRODUCT ? (groupPaid ? 0 : configured) : grant;
  const ledgerKey =
    skip && input.evidenceGroup
      ? input.evidenceGroup
      : realActionBaseLedgerKey(input.evidenceKey);
  const at = now.toISOString();

  let baseBreakdown: RealActionGoldBreakdown | undefined;
  if (!skip && grant > 0) {
    const ins = await creditGoldFromLifestyleActivity(tx, grant, `Action réelle — ${input.actionKind}`, ledgerKey, at);
    if (ins.status === 'duplicate' || ins.status === 'lifestyle_suppressed') return null;
    if (creditInserted(ins)) {
      baseBreakdown = {
        grossGold: ins.gross,
        debtAbsorbed: ins.debtSettled,
        netGold: ins.netCredited,
      };
    }
  }

  await tx.runAsync(
      `INSERT INTO real_action_base_rewards
         (id, evidence_key, evidence_group, source, action_kind, base_gold, ledger_key, occurred_at, created_at, policy_version)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      createId('rab'),
      input.evidenceKey,
      input.evidenceGroup,
      input.source,
      input.actionKind,
      LIFESTYLE_PRODUCT ? auditBase : grant,
      ledgerKey,
      input.occurredAt,
      at,
      version,
    );

  let lifestylePoints = 0;
  if (LIFESTYLE_PRODUCT && auditBase > 0) {
    lifestylePoints = await creditLifestylePointsForAction(tx, {
      actionKind: input.actionKind,
      configuredAmount: auditBase,
      evidenceKey: input.evidenceKey,
      origin: `Action — ${input.actionKind}`,
      occurredAt: input.occurredAt,
      createdAt: at,
      idempotencySuffix: input.evidenceKey,
    });
  }

  if (grant > 0) {
    const net = baseBreakdown?.netGold ?? grant;
    const debt = baseBreakdown?.debtAbsorbed ?? 0;
    if (lifestylePoints > 0) requestLifestylePointsSync();
    return {
      baseGold: net,
      baseBreakdown,
      nominalGold: configured > grant ? configured : configured > net ? configured : undefined,
      nonPaymentReason: net <= 0 && debt > 0 ? 'debt_absorbed_only' : undefined,
      lifestylePoints: lifestylePoints > 0 ? lifestylePoints : undefined,
    };
  }
  if (LIFESTYLE_PRODUCT && lifestylePoints > 0) {
    requestLifestylePointsSync();
    return {
      baseGold: 0,
      lifestylePoints,
      nominalGold: configured > 0 ? configured : undefined,
    };
  }
  if (skip) return null;
  if (groupPaid) {
    return {
      baseGold: 0,
      nonPaymentReason: 'group_already_paid',
      nominalGold: configured,
      baseBreakdown: { grossGold: 0, netGold: 0, debtAbsorbed: 0 },
    };
  }
  return {
    baseGold: 0,
    capReached: true,
    nonPaymentReason: 'cap_reached',
    nominalGold: configured,
    baseBreakdown: { grossGold: 0, netGold: 0, debtAbsorbed: 0 },
  };
}

/**
 * Bonus de quête (×2) : une fois par instance. Le montant est celui de la récompense de base RÉELLEMENT obtenue pour
 * la preuve concernée × multiplicateur. Aucune base obtenue (hors règle de quête historique) → aucun bonus : il n'existe
 * plus de montant théorique de repli.
 */
export async function creditQuestBonus(
  tx: Conn,
  opts: {
    instanceId: string;
    evidenceKey: string;
    questTitle: string;
    now: Date;
  },
): Promise<number> {
  const row = await getBaseRewardRow(tx, opts.evidenceKey);
  const base = row?.baseGold ?? 0;
  const bonus = Math.max(0, Math.floor(base * QUEST_BONUS_MULTIPLIER));
  if (bonus <= 0) return 0;

  if (LIFESTYLE_PRODUCT) {
    const at = opts.now.toISOString();
    const pts = await creditLifestyleQuestBonus(tx, {
      instanceId: opts.instanceId,
      baseEligible: base,
      questTitle: opts.questTitle,
      evidenceKey: opts.evidenceKey,
      occurredAt: at,
      createdAt: at,
    });
    if (pts > 0) requestLifestylePointsSync();
    return pts;
  }

  const earned = await getSharedGoldEarnedToday(tx, utcDayStart(opts.now));
  const grant = Math.max(0, computeSharedGoldGrant(base + bonus, Math.max(0, earned - base)) - base);
  if (grant <= 0) return 0;

  const key = realActionBonusLedgerKey(opts.instanceId);
  const ins = await creditGoldFromLifestyleActivity(tx, grant, `Bonus quête — ${opts.questTitle}`, key, opts.now.toISOString());
  return creditInserted(ins) ? ins.netCredited : 0;
}

export type QuestBonusCredit = {
  netGold: number;
  bonusBreakdown?: RealActionGoldBreakdown;
};

/** Variante structurée pour notifications (dette incluse). */
export async function creditQuestBonusDetailed(
  tx: Conn,
  opts: {
    instanceId: string;
    evidenceKey: string;
    questTitle: string;
    now: Date;
  },
): Promise<QuestBonusCredit> {
  const row = await getBaseRewardRow(tx, opts.evidenceKey);
  const base = row?.baseGold ?? 0;
  const bonus = Math.max(0, Math.floor(base * QUEST_BONUS_MULTIPLIER));
  if (bonus <= 0) return { netGold: 0 };

  if (LIFESTYLE_PRODUCT) {
    const at = opts.now.toISOString();
    const pts = await creditLifestyleQuestBonus(tx, {
      instanceId: opts.instanceId,
      baseEligible: base,
      questTitle: opts.questTitle,
      evidenceKey: opts.evidenceKey,
      occurredAt: at,
      createdAt: at,
    });
    if (pts > 0) requestLifestylePointsSync();
    return { netGold: pts };
  }

  const earned = await getSharedGoldEarnedToday(tx, utcDayStart(opts.now));
  const grant = Math.max(0, computeSharedGoldGrant(base + bonus, Math.max(0, earned - base)) - base);
  if (grant <= 0) return { netGold: 0 };

  const key = realActionBonusLedgerKey(opts.instanceId);
  const ins = await creditGoldFromLifestyleActivity(tx, grant, `Bonus quête — ${opts.questTitle}`, key, opts.now.toISOString());
  if (!creditInserted(ins)) return { netGold: 0 };
  return {
    netGold: ins.netCredited,
    bonusBreakdown: {
      grossGold: ins.gross,
      debtAbsorbed: ins.debtSettled,
      netGold: ins.netCredited,
    },
  };
}

/** Bonus potentiel pour une liste de preuves (même règle que le paiement : or de base réellement obtenu uniquement). */
export async function sumQuestBonusForEvidenceKeys(
  tx: Conn,
  items: Array<{ evidenceKey: string }>,
  now: Date,
): Promise<number> {
  let total = 0;
  for (const it of items) {
    const row = await getBaseRewardRow(tx, it.evidenceKey);
    total += Math.max(0, Math.floor((row?.baseGold ?? 0) * QUEST_BONUS_MULTIPLIER));
  }
  return sharedGoldGrantForConfigured(tx, now, total);
}
