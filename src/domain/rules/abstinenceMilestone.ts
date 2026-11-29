/** Paliers 30 min pour chronos d'abstinence (vape, pornographie, futur alcool). */

import { stepLabel, stepsReached, type TierTimelineChip } from './vapeMain';

export type MilestoneVisualState = 'future' | 'reached_unconfirmed' | 'paid' | 'validated_zero' | 'next';

export interface MilestoneRailNode {
  step: number;
  label: string;
  state: MilestoneVisualState;
}

/** Fenêtre horizontale autour du prochain palier — jamais des milliers de nœuds. */
export function milestoneRailNodes(
  durationSec: number,
  stepsPending: number,
  opts?: { maxNodes?: number; stepSec?: number },
): MilestoneRailNode[] {
  const maxNodes = opts?.maxNodes ?? 9;
  const safe = Math.max(0, Math.floor(durationSec));
  const reached = stepsReached(safe);
  const pending = Math.max(0, Math.floor(stepsPending));
  const validatedThrough = Math.max(0, reached - pending);
  const focus = Math.max(1, reached + 1);
  const half = Math.floor(maxNodes / 2);
  const from = Math.max(1, focus - half);
  const to = from + maxNodes - 1;
  const out: MilestoneRailNode[] = [];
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

export function claimedStepsMap(
  claims: ReadonlyArray<{ kind: string; step: number; grantedGold: number }>,
): Map<number, number> {
  const m = new Map<number, number>();
  for (const c of claims) {
    if (c.kind === 'step') m.set(c.step, c.grantedGold);
  }
  return m;
}

/** États de frise dérivés des lignes `*_claims` (payé vs validé à 0 or), pas de l'estimation `stepsPending`. */
export function milestoneRailNodesFromClaimedSteps(
  reached: number,
  claimedByStep: ReadonlyMap<number, number>,
  opts?: { maxNodes?: number; label?: (step: number) => string },
): MilestoneRailNode[] {
  const maxNodes = opts?.maxNodes ?? 9;
  const label = opts?.label ?? stepLabel;
  const focus = Math.max(1, reached + 1);
  const half = Math.floor(maxNodes / 2);
  const from = Math.max(1, focus - half);
  const to = from + maxNodes - 1;
  const out: MilestoneRailNode[] = [];
  for (let step = from; step <= to; step++) {
    let state: MilestoneVisualState;
    const claimed = claimedByStep.get(step);
    if (claimed != null) {
      state = claimed > 0 ? 'paid' : 'validated_zero';
    } else if (step > reached + 1) state = 'future';
    else if (step === reached + 1 || (reached === 0 && step === 1)) state = 'next';
    else if (step <= reached) state = 'reached_unconfirmed';
    else state = 'future';
    out.push({ step, label: label(step), state });
  }
  return out;
}

/** Convertit les chips legacy en nœuds enrichis quand le pending n'est pas connu (intervalle sans claim). */
export function chipsToFallbackRail(chips: TierTimelineChip[]): MilestoneRailNode[] {
  return chips.map((c) => ({
    step: c.step,
    label: c.label,
    state:
      c.status === 'ahead'
        ? 'future'
        : c.status === 'next'
          ? 'next'
          : 'reached_unconfirmed',
  }));
}