import { create } from 'zustand';
import type { RealActionFeedback, RealActionGoldBreakdown } from '../domain/services/realActionRewardPolicy';

export type RewardNotificationPayload = {
  id: string;
  icon?: string;
  actionLabel: string;
  realAction?: RealActionFeedback | null;
  questBonusGold?: number;
  shards?: number;
  xp?: number;
  debtGold?: number;
  /** Synthèse nette affichée (base+bonus nets, après dettes). */
  netGoldTotal?: number;
  debtAbsorbedTotal?: number;
  grossGoldTotal?: number;
  baseBreakdown?: RealActionGoldBreakdown;
  bonusBreakdown?: RealActionGoldBreakdown;
  detail?: string | null;
  /** Gain nul mais action enregistrée */
  zeroGain?: boolean;
};

const DISMISS_MS = 2500;

type RewardNotificationState = {
  current: RewardNotificationPayload | null;
  visible: boolean;
  show: (payload: Omit<RewardNotificationPayload, 'id'>) => void;
  dismiss: () => void;
};

let dismissTimer: ReturnType<typeof setTimeout> | null = null;

function nextId() {
  return `rn-${Date.now()}-${Math.floor(Math.random() * 1e6)}`;
}

export const useRewardNotificationStore = create<RewardNotificationState>((set) => ({
  current: null,
  visible: false,
  show: (payload) => {
    if (dismissTimer) clearTimeout(dismissTimer);
    const full = { ...payload, id: nextId() };
    set({ current: full, visible: true });
    dismissTimer = setTimeout(() => {
      set({ visible: false });
      dismissTimer = setTimeout(() => set({ current: null }), 280);
    }, DISMISS_MS);
  },
  dismiss: () => {
    if (dismissTimer) clearTimeout(dismissTimer);
    set({ visible: false });
    setTimeout(() => set({ current: null }), 280);
  },
}));

export function showRewardNotification(payload: Omit<RewardNotificationPayload, 'id'>) {
  useRewardNotificationStore.getState().show(payload);
}