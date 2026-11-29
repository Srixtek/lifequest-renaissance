/** Règles pures du chrono d'abstinence alcool volontaire (aucune I/O). */

import {
  milestoneRailNodesFromClaimedSteps,
  type MilestoneRailNode,
  type MilestoneVisualState,
} from './abstinenceMilestone';

const H = 3600;
const DAY = 24 * H;

/** Paliers fixes puis +1 jour par palier après 72 h. */
const FIXED_TIER_SEC: readonly number[] = [6 * H, 12 * H, 24 * H, 48 * H, 72 * H];

export const ALCOHOL_STEP_GOLD = 2;

/** Seuils de record (minutes) — identiques au modèle vape (60 min+). */
export const ALCOHOL_RECORD_BONUS: ReadonlyArray<{ minutes: number; gold: number }> = [
  { minutes: 60, gold: 4 },
  { minutes: 120, gold: 5 },
  { minutes: 240, gold: 6 },
  { minutes: 480, gold: 8 },
  { minutes: 720, gold: 10 },
  { minutes: 1440, gold: 12 },
  { minutes: 2880, gold: 15 },
  { minutes: 4320, gold: 15 },
  { minutes: 10080, gold: 20 },
];

export interface SafeElapsed {
  sec: number;
  anomaly: boolean;
}

export function safeElapsedSec(startedAtIso: string, endMs: number): SafeElapsed {
  const start = Date.parse(startedAtIso);
  if (!Number.isFinite(start) || !Number.isFinite(endMs)) return { sec: 0, anomaly: true };
  if (endMs < start) return { sec: 0, anomaly: true };
  return { sec: Math.floor((endMs - start) / 1000), anomaly: false };
}

export function tierThresholdSec(step: number): number {
  if (!Number.isFinite(step) || step < 1) return 0;
  if (step <= FIXED_TIER_SEC.length) return FIXED_TIER_SEC[step - 1]!;
  return FIXED_TIER_SEC[FIXED_TIER_SEC.length - 1]! + (step - FIXED_TIER_SEC.length) * DAY;
}

export function tiersReached(durationSec: number): number {
  if (!Number.isFinite(durationSec) || durationSec < FIXED_TIER_SEC[0]!) return 0;
  for (let i = 0; i < FIXED_TIER_SEC.length; i++) {
    if (durationSec < FIXED_TIER_SEC[i]!) return i;
  }
  const after72 = durationSec - FIXED_TIER_SEC[FIXED_TIER_SEC.length - 1]!;
  return FIXED_TIER_SEC.length + Math.floor(after72 / DAY);
}

export function stepGold(_step: number): number {
  return ALCOHOL_STEP_GOLD;
}

export function stepLabel(step: number): string {
  return formatDuration(tierThresholdSec(step));
}

export interface NextTier {
  step: number;
  label: string;
  remainingSec: number;
  progress: number;
}

export function nextTierInfo(durationSec: number): NextTier {
  const safe = Number.isFinite(durationSec) && durationSec > 0 ? durationSec : 0;
  const reached = tiersReached(safe);
  const step = reached + 1;
  const threshold = tierThresholdSec(step);
  const prior = step > 1 ? tierThresholdSec(step - 1) : 0;
  const into = safe - prior;
  const span = threshold - prior;
  return {
    step,
    label: stepLabel(step),
    remainingSec: Math.max(0, threshold - safe),
    progress: span > 0 ? Math.min(1, into / span) : 0,
  };
}

export function recordThresholdsCrossed(
  durationSec: number,
  priorBestSec: number,
): Array<{ minutes: number; gold: number }> {
  if (!Number.isFinite(durationSec) || durationSec <= 0) return [];
  return ALCOHOL_RECORD_BONUS.filter((t) => durationSec >= t.minutes * 60 && t.minutes * 60 > priorBestSec);
}

export function stepLedgerKey(sessionId: string, step: number): string {
  return `alcohol:abstinence:${sessionId}:step:${step}`;
}

export function recordLedgerKey(thresholdMinutes: number): string {
  return `alcohol:abstinence:record:${thresholdMinutes}`;
}

export function formatDuration(totalSec: number): string {
  const s = Math.max(0, Math.floor(totalSec));
  const d = Math.floor(s / 86400);
  const h = Math.floor((s % 86400) / 3600);
  const m = Math.floor((s % 3600) / 60);
  if (d > 0) return `${d} j ${h} h`;
  if (h > 0) return `${h} h ${String(m).padStart(2, '0')} min`;
  if (m > 0) return `${m} min`;
  return `${s} s`;
}

export const MAX_STEPS_PER_CLAIM = 2000;

export interface ClaimAllocation {
  records: Array<{ minutes: number; gold: number }>;
  paidSteps: Array<{ step: number; gold: number }>;
  zeroGoldSteps: number[];
  granted: number;
}

export function allocateClaim(
  records: ReadonlyArray<{ minutes: number; gold: number }>,
  stepNumbers: ReadonlyArray<number>,
  remainingGold: number,
): ClaimAllocation {
  let left = Math.max(0, Math.floor(remainingGold));
  const out: ClaimAllocation = { records: [], paidSteps: [], zeroGoldSteps: [], granted: 0 };
  for (const r of records) {
    const gold = Math.min(r.gold, left);
    if (gold <= 0) continue;
    out.records.push({ minutes: r.minutes, gold });
    out.granted += gold;
    left -= gold;
  }
  for (const step of stepNumbers) {
    const gold = Math.min(stepGold(step), left);
    if (gold > 0) {
      out.paidSteps.push({ step, gold });
      out.granted += gold;
      left -= gold;
    } else {
      out.zeroGoldSteps.push(step);
    }
  }
  return out;
}

export interface ClaimOfferTexts {
  summary: string;
  confirmLabel: string;
  zeroGold: boolean;
}

export function claimOfferTexts(o: {
  stepsPending: number;
  recordBonusCount: number;
  creditableGold: number;
  dailyGoldRemaining: number;
  dailyGoldCap: number;
}): ClaimOfferTexts {
  const steps = `${o.stepsPending} palier${o.stepsPending > 1 ? 's' : ''}`;
  if (o.creditableGold <= 0) {
    return {
      zeroGold: true,
      summary:
        `${steps} atteint${o.stepsPending > 1 ? 's' : ''}. Plafond d'or du jour atteint (${o.dailyGoldCap} or) : ` +
        "tu peux valider, 0 or (plafond atteint). Une fois validé, un palier ne rapporte plus jamais d'or.",
      confirmLabel: 'Oui, valider (0 or)',
    };
  }
  const bonus = o.recordBonusCount > 0 ? ' + bonus de record' : '';
  const base = o.stepsPending > 0 ? `${steps} à confirmer${bonus}` : `Bonus de record à confirmer`;
  return {
    zeroGold: false,
    summary: `${base} : +${o.creditableGold} or (plafond du jour : ${o.dailyGoldRemaining} or restants).`,
    confirmLabel: `Oui, je confirme (+${o.creditableGold} or)`,
  };
}

export interface AlcoholMilestoneRailNode {
  step: number;
  label: string;
  state: MilestoneVisualState;
}

export function milestoneRailNodesForAlcoholFromClaims(
  durationSec: number,
  claimedByStep: ReadonlyMap<number, number>,
  maxNodes = 9,
): MilestoneRailNode[] {
  const safe = Math.max(0, Math.floor(durationSec));
  const reached = tiersReached(safe);
  return milestoneRailNodesFromClaimedSteps(reached, claimedByStep, {
    maxNodes,
    label: stepLabel,
  });
}

export function milestoneRailNodesForAlcohol(
  durationSec: number,
  stepsPending: number,
  maxNodes = 9,
): AlcoholMilestoneRailNode[] {
  const safe = Math.max(0, Math.floor(durationSec));
  const reached = tiersReached(safe);
  const pending = Math.max(0, Math.floor(stepsPending));
  const validatedThrough = Math.max(0, reached - pending);
  const focus = Math.max(1, reached + 1);
  const half = Math.floor(maxNodes / 2);
  const from = Math.max(1, focus - half);
  const to = from + maxNodes - 1;
  const out: AlcoholMilestoneRailNode[] = [];
  for (let step = from; step <= to; step++) {
    let state: MilestoneVisualState;
    if (step > reached + 1) state = 'future';
    else if (step === reached + 1 || (reached === 0 && step === 1)) state = 'next';
    else if (step <= validatedThrough) state = 'validated_zero';
    else if (step <= reached) state = 'reached_unconfirmed';
    else state = 'future';
    out.push({ step, label: stepLabel(step), state });
  }
  return out;
}