import type { RealActionFeedback } from './realActionRewardPolicy';
import { showRewardNotification } from '../../state/rewardNotificationStore';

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
  const base = opts.realAction?.baseGold ?? 0;
  const bonus = opts.questBonusGold ?? opts.realAction?.questBonusGold ?? 0;
  const zeroGain =
    base <= 0 &&
    bonus <= 0 &&
    !(opts.shards && opts.shards > 0) &&
    !(opts.xp && opts.xp > 0) &&
    !opts.realAction?.capReached;
  showRewardNotification({ ...opts, zeroGain });
}

/** Paliers chrono (vape / porn / alcool) : or net crédité cette validation. */
export function notifyChronoGoldClaim(
  icon: string,
  actionLabel: string,
  grantedGold: number,
  opts?: { capReached?: boolean; detail?: string | null },
) {
  const capReached = !!opts?.capReached;
  if (grantedGold <= 0 && !capReached) return;
  notifyRealActionReward({
    icon,
    actionLabel,
    realAction: {
      baseGold: grantedGold,
      capReached: capReached && grantedGold <= 0,
    },
    detail: opts?.detail,
  });
}