import type { RealActionFeedback } from './realActionRewardPolicy';
import { playMilestoneConfirmFx } from './milestoneConfirmFx';
import { showRewardNotification } from '../../state/rewardNotificationStore';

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
  const { base, bonus, net, gross, debt } = goldTotals(opts.realAction, opts.questBonusGold);
  const zeroGain =
    base <= 0 &&
    bonus <= 0 &&
    !(opts.shards && opts.shards > 0) &&
    !(opts.xp && opts.xp > 0) &&
    !opts.realAction?.capReached;
  showRewardNotification({
    ...opts,
    zeroGain,
    netGoldTotal: net,
    grossGoldTotal: gross,
    debtAbsorbedTotal: debt,
    baseBreakdown: opts.realAction?.baseBreakdown,
    bonusBreakdown: opts.realAction?.bonusBreakdown,
  });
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
  },
) {
  const capReached = !!opts?.capReached;
  if (grantedGold <= 0 && !capReached) return;
  if (grantedGold > 0) playMilestoneConfirmFx();
  const gross = opts?.grossGold ?? grantedGold;
  const debt = opts?.debtAbsorbed ?? 0;
  notifyRealActionReward({
    icon,
    actionLabel,
    realAction: {
      baseGold: grantedGold,
      capReached: capReached && grantedGold <= 0,
      baseBreakdown:
        debt > 0 || gross !== grantedGold
          ? { grossGold: gross, netGold: grantedGold, debtAbsorbed: debt }
          : undefined,
    },
    detail: opts?.detail,
  });
}