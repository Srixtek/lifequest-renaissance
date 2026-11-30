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