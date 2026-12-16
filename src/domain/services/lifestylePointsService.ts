import type { Db } from '../../data/db/client';
import type { SqlRunner } from '../../data/db/sqlRunner';
import { LIFESTYLE_PRODUCT } from '../../config/lifestyleProduct';
import * as lifestylePointsRepo from '../../data/db/repositories/lifestylePointsRepo';
import {
  LIFESTYLE_POINTS_SCALE_VERSION,
  lifestylePointsCategoryForActionKind,
  lifestylePointsForActionKind,
  lifestylePointsForPersonalDifficulty,
  lifestyleQuestBonusPoints,
  type LifestylePointsCategory,
} from '../economy/lifestylePointsPolicy';
import type { RealActionKind } from './realActionRewardPolicy';
import type { PersonalQuestDifficulty } from '../economy/personalQuestReward';
import { realActionBonusLedgerKey } from './realActionRewardService';

type Conn = Db | SqlRunner;

export const lifestylePointsLedgerKey = (suffix: string) => `lifestyle-points:${suffix}`;
export const lifestylePointsCompensationKey = (ref: string) => `lifestyle-points:compensation:${ref}`;

export async function getLifestylePointsTotal(db: Conn): Promise<number> {
  return lifestylePointsRepo.getTotalPoints(db);
}

/** Métrique succès « points » — étoiles des actions, pas les récompenses de paliers. */
export async function getLifestylePointsFromActivities(db: Conn): Promise<number> {
  return lifestylePointsRepo.getActivityPointsTotal(db);
}

export async function creditLifestylePointsForAction(
  tx: Conn,
  opts: {
    actionKind: RealActionKind;
    configuredAmount?: number;
    evidenceKey: string;
    origin: string;
    occurredAt: string;
    createdAt: string;
    idempotencySuffix: string;
  },
): Promise<number> {
  if (!LIFESTYLE_PRODUCT) return 0;
  const nominal = opts.configuredAmount ?? lifestylePointsForActionKind(opts.actionKind);
  if (nominal <= 0) return 0;
  const ins = await lifestylePointsRepo.insertPoints(tx, {
    amount: nominal,
    category: lifestylePointsCategoryForActionKind(opts.actionKind),
    origin: opts.origin,
    evidenceKey: opts.evidenceKey,
    idempotencyKey: lifestylePointsLedgerKey(opts.idempotencySuffix),
    scaleVersion: LIFESTYLE_POINTS_SCALE_VERSION,
    occurredAt: opts.occurredAt,
    createdAt: opts.createdAt,
  });
  return ins.status === 'inserted' ? ins.amount : 0;
}

export async function creditLifestyleQuestBonus(
  tx: Conn,
  opts: {
    instanceId: string;
    baseEligible: number;
    questTitle: string;
    evidenceKey: string;
    occurredAt: string;
    createdAt: string;
  },
): Promise<number> {
  if (!LIFESTYLE_PRODUCT) return 0;
  const bonus = lifestyleQuestBonusPoints(opts.baseEligible);
  if (bonus <= 0) return 0;
  const ins = await lifestylePointsRepo.insertPoints(tx, {
    amount: bonus,
    category: 'mission',
    origin: `Bonus mission — ${opts.questTitle}`,
    evidenceKey: opts.evidenceKey,
    idempotencyKey: lifestylePointsLedgerKey(realActionBonusLedgerKey(opts.instanceId)),
    scaleVersion: LIFESTYLE_POINTS_SCALE_VERSION,
    occurredAt: opts.occurredAt,
    createdAt: opts.createdAt,
  });
  return ins.status === 'inserted' ? ins.amount : 0;
}

export async function creditLifestylePersonalQuest(
  tx: Conn,
  opts: {
    instanceId: string;
    difficulty: PersonalQuestDifficulty;
    title: string;
    occurredAt: string;
    createdAt: string;
  },
): Promise<number> {
  if (!LIFESTYLE_PRODUCT) return 0;
  const pts = lifestylePointsForPersonalDifficulty(opts.difficulty);
  if (pts <= 0) return 0;
  const ins = await lifestylePointsRepo.insertPoints(tx, {
    amount: pts,
    category: 'objectif_perso',
    origin: `Objectif perso — ${opts.title}`,
    evidenceKey: `personal-quest:${opts.instanceId}`,
    idempotencyKey: lifestylePointsLedgerKey(`personal-quest:${opts.instanceId}`),
    scaleVersion: LIFESTYLE_POINTS_SCALE_VERSION,
    occurredAt: opts.occurredAt,
    createdAt: opts.createdAt,
  });
  return ins.status === 'inserted' ? ins.amount : 0;
}

export async function creditLifestyleRenewableGrant(
  tx: Conn,
  opts: {
    instanceId: string;
    amount: number;
    title: string;
    category?: LifestylePointsCategory;
    occurredAt: string;
    createdAt: string;
  },
): Promise<number> {
  if (!LIFESTYLE_PRODUCT || opts.amount <= 0) return 0;
  const ins = await lifestylePointsRepo.insertPoints(tx, {
    amount: opts.amount,
    category: opts.category ?? 'mission',
    origin: `Mission — ${opts.title}`,
    evidenceKey: `renewable:${opts.instanceId}`,
    idempotencyKey: lifestylePointsLedgerKey(`renewable:${opts.instanceId}`),
    scaleVersion: LIFESTYLE_POINTS_SCALE_VERSION,
    occurredAt: opts.occurredAt,
    createdAt: opts.createdAt,
  });
  return ins.status === 'inserted' ? ins.amount : 0;
}

/** Compensation append-only : retire les points crédités pour une preuve (correction activité). */
export async function compensateLifestylePointsForEvidence(
  tx: Conn,
  evidenceKey: string,
  reason: string,
  createdAt: string,
): Promise<number> {
  if (!LIFESTYLE_PRODUCT) return 0;
  const paid = await lifestylePointsRepo.sumPositiveForEvidence(tx, evidenceKey);
  if (paid <= 0) return 0;
  const ref = lifestylePointsCompensationKey(evidenceKey);
  const dup = await lifestylePointsRepo.hasIdempotencyKey(tx, ref);
  if (dup) return 0;
  const ins = await lifestylePointsRepo.insertPoints(tx, {
    amount: -paid,
    category: 'compensation',
    origin: reason,
    evidenceKey,
    idempotencyKey: ref,
    compensationRef: evidenceKey,
    scaleVersion: LIFESTYLE_POINTS_SCALE_VERSION,
    occurredAt: createdAt,
    createdAt,
  });
  return ins.status === 'inserted' ? ins.amount : 0;
}

export async function compensateLifestylePointsByLedgerSuffix(
  tx: Conn,
  suffix: string,
  evidenceKey: string | null,
  reason: string,
  createdAt: string,
  reverseAmount: number,
  category: LifestylePointsCategory = 'compensation',
): Promise<number> {
  if (!LIFESTYLE_PRODUCT || reverseAmount <= 0) return 0;
  const ref = lifestylePointsCompensationKey(suffix);
  const dup = await lifestylePointsRepo.hasIdempotencyKey(tx, ref);
  if (dup) return 0;
  const ins = await lifestylePointsRepo.insertPoints(tx, {
    amount: -reverseAmount,
    category,
    origin: reason,
    evidenceKey,
    idempotencyKey: ref,
    compensationRef: suffix,
    scaleVersion: LIFESTYLE_POINTS_SCALE_VERSION,
    occurredAt: createdAt,
    createdAt,
  });
  return ins.status === 'inserted' ? ins.amount : 0;
}