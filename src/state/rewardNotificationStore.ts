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
  /** Montant nominal avant plafond / courbe journalière */
  nominalGold?: number;
  /** Points motivation (produit Lifestyle). */
  lifestylePoints?: number;
  /** Raison explicite lorsque aucun or n’est versé */
  nonPaymentReason?:
    | 'cap_reached'
    | 'policy_inactive'
    | 'duplicate_proof'
    | 'debt_absorbed_only'
    | 'not_eligible'
    | 'group_already_paid'
    | null;
};

const DISMISS_MS = 2500;

type RewardNotificationState = {
  current: RewardNotificationPayload | null;
  visible: boolean;
  show: (payload: Omit<RewardNotificationPayload, 'id'>) => void;
  dismiss: () => void;
};

let dismissTimer: ReturnType<typeof setTimeout> | null = null;
let hideTimer: ReturnType<typeof setTimeout> | null = null;

function clearDismissTimers() {
  if (dismissTimer) clearTimeout(dismissTimer);
  if (hideTimer) clearTimeout(hideTimer);
  dismissTimer = null;
  hideTimer = null;
}

function nextId() {
  return `rn-${Date.now()}-${Math.floor(Math.random() * 1e6)}`;
}

export const useRewardNotificationStore = create<RewardNotificationState>((set) => ({
  current: null,
  visible: false,
  show: (payload) => {
    clearDismissTimers();
    const full = { ...payload, id: nextId() };
    set({ current: full, visible: true });
    dismissTimer = setTimeout(() => {
      set({ visible: false });
      hideTimer = setTimeout(() => set({ current: null }), 280);
    }, DISMISS_MS);
  },
  dismiss: () => {
    clearDismissTimers();
    set({ visible: false });
    hideTimer = setTimeout(() => set({ current: null }), 280);
  },
}));

export function showRewardNotification(payload: Omit<RewardNotificationPayload, 'id'>) {
  useRewardNotificationStore.getState().show(payload);
}