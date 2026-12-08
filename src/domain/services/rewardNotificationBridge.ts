import type { RealActionFeedback } from './realActionRewardPolicy';
import { playMilestoneConfirmFx } from './milestoneConfirmFx';
import { showRewardNotification, type RewardNotificationPayload } from '../../state/rewardNotificationStore';
import { requestProgressionEconomySync } from './progressionUiSync';
import { LIFESTYLE_PRODUCT } from '../../config/lifestyleProduct';
import { requestLifestylePointsSync } from './lifestylePointsUiSync';

function goldTotals(fb: RealActionFeedback | null | undefined, questBonusGold?: number) {
  const base = fb?.baseGold ?? 0;
  const bonus = questBonusGold ?? fb?.questBonusGold ?? 0;
  const baseGross = fb?.baseBreakdown?.grossGold ?? base;
  const bonusGross = fb?.bonusBreakdown?.grossGold ?? bonus;
  const debt =
    (fb?.baseBreakdown?.debtAbsorbed ?? 0) + (fb?.bonusBreakdown?.debtAbsorbed ?? 0);
  const gross = baseGross + bonusGross;
  const net = base + bonus;
  return { base, bonus, net, gross, debt };
}

export function notifyRealActionReward(opts: {
  actionLabel: string;
  icon?: string;
  realAction?: RealActionFeedback | null;
  questBonusGold?: number;
  shards?: number;
  xp?: number;
  debtGold?: number;
  detail?: string | null;
}) {
  const lifestylePts = (opts.realAction?.lifestylePoints ?? 0) + (opts.questBonusGold ?? 0);
  const { base, bonus, net, gross, debt } = goldTotals(opts.realAction, opts.questBonusGold);
  const cap = !!opts.realAction?.capReached;
  const zeroGain =
    base <= 0 &&
    bonus <= 0 &&
    (!LIFESTYLE_PRODUCT || lifestylePts <= 0) &&
    !(opts.shards && opts.shards > 0) &&
    !(opts.xp && opts.xp > 0) &&
    !cap &&
    !opts.debtGold;
  let nonPaymentReason: RewardNotificationPayload['nonPaymentReason'] =
    opts.realAction?.nonPaymentReason ?? null;
  if (!nonPaymentReason) {
    if (zeroGain) {
      if (debt > 0 && gross > 0) nonPaymentReason = 'debt_absorbed_only';
      else if (cap) nonPaymentReason = 'cap_reached';
      else nonPaymentReason = 'not_eligible';
    } else if (debt > 0 && net <= 0 && gross > 0) {
      nonPaymentReason = 'debt_absorbed_only';
    }
  }
  const rawNominal =
    opts.realAction?.nominalGold ??
    (opts.realAction?.baseBreakdown?.grossGold ?? base) + (opts.realAction?.bonusBreakdown?.grossGold ?? bonus);
  const nominalGold = rawNominal > net ? rawNominal : gross > net ? gross : undefined;
  showRewardNotification({
    ...opts,
    lifestylePoints: LIFESTYLE_PRODUCT ? lifestylePts : undefined,
    zeroGain,
    netGoldTotal: net,
    grossGoldTotal: gross,
    debtAbsorbedTotal: debt,
    nominalGold,
    nonPaymentReason,
    baseBreakdown: opts.realAction?.baseBreakdown,
    bonusBreakdown: opts.realAction?.bonusBreakdown,
  });
  if (!zeroGain || (opts.xp ?? 0) > 0 || (opts.shards ?? 0) > 0 || cap) {
    requestProgressionEconomySync();
  }
  if (LIFESTYLE_PRODUCT && lifestylePts > 0) {
    requestLifestylePointsSync();
  }
}

/** Paliers chrono (vape / porn / alcool) : or net crédité cette validation. */
export function notifyChronoGoldClaim(
  icon: string,
  actionLabel: string,
  grantedGold: number,
  opts?: {
    capReached?: boolean;
    detail?: string | null;
    grossGold?: number;
    debtAbsorbed?: number;
    lifestylePoints?: number;
  },
) {
  const capReached = !!opts?.capReached;
  const pts = opts?.lifestylePoints ?? 0;
  if (grantedGold <= 0 && pts <= 0 && !capReached) return;
  playMilestoneConfirmFx();
  const gross = opts?.grossGold ?? grantedGold;
  const debt = opts?.debtAbsorbed ?? 0;
  notifyRealActionReward({
    icon,
    actionLabel,
    realAction: {
      baseGold: grantedGold,
      lifestylePoints: LIFESTYLE_PRODUCT && pts > 0 ? pts : undefined,
      capReached: capReached && grantedGold <= 0,
      baseBreakdown:
        debt > 0 || gross !== grantedGold
          ? { grossGold: gross, netGold: grantedGold, debtAbsorbed: debt }
          : undefined,
    },
    detail: opts?.detail,
  });
}