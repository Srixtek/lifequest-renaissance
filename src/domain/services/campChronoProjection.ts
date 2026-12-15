import {
  milestoneRailNodes,
  milestoneRailNodesFromClaimedSteps,
  type MilestoneRailNode,
} from '../rules/abstinenceMilestone';
import {
  formatDuration as formatAlcoholDuration,
  milestoneRailNodesForAlcoholFromClaims,
  nextTierInfo,
  stepLabel as alcoholStepLabel,
  tiersReached,
} from '../rules/alcoholMain';
import { nextStepInfo as pornNextStepInfo } from '../rules/pornMain';
import {
  formatDuration as formatVapeDuration,
  nextStepInfo,
  safeElapsedSec,
  stepLabel as vapeStepLabel,
  stepsReached,
} from '../rules/vapeMain';

export type CampChronoKind = 'vape' | 'porn' | 'alcohol' | 'screen' | 'challenge' | 'personal';

export type CampChronoProjection = {
  elapsedSec: number;
  timerLabel: string;
  next: { label: string; remainingSec: number; progress: number } | null;
  railNodes: MilestoneRailNode[];
};

function claimedMap(claimedSteps: Record<number, number>): Map<number, number> {
  return new Map(Object.entries(claimedSteps).map(([k, v]) => [Number(k), v]));
}

export function computeCampChronoProjection(input: {
  kind: CampChronoKind;
  startedAt: string | null;
  nowMs: number;
  stepsPending: number;
  claimedSteps: Record<number, number>;
  timeFormat: 'vape' | 'alcohol';
  targetDurationSec?: number | null;
}): CampChronoProjection | null {
  const { kind, startedAt, nowMs, stepsPending, claimedSteps, timeFormat, targetDurationSec } = input;
  if (!startedAt) return null;

  const elapsed = safeElapsedSec(startedAt, nowMs);
  if (elapsed.anomaly) {
    return {
      elapsedSec: 0,
      timerLabel: 'Horloge incohérente',
      next: null,
      railNodes: [],
    };
  }

  const elapsedSec = Math.max(0, elapsed.sec);
  const formatDuration = timeFormat === 'alcohol' ? formatAlcoholDuration : formatVapeDuration;
  const timerLabel = elapsedSec > 0 ? formatDuration(elapsedSec) : '0:00';

  if (kind === 'personal') {
    const target = Math.max(60, targetDurationSec ?? 600);
    const progress = Math.min(1, elapsedSec / target);
    return {
      elapsedSec,
      timerLabel,
      next: {
        label: 'Objectif perso',
        remainingSec: Math.max(0, target - elapsedSec),
        progress,
      },
      railNodes: [],
    };
  }

  if (kind === 'screen' || kind === 'challenge') {
    const target = Math.max(60, targetDurationSec ?? 30 * 60);
    const progress = Math.min(1, elapsedSec / target);
    return {
      elapsedSec,
      timerLabel,
      next: {
        label: kind === 'screen' ? 'Sans écran' : 'Défi',
        remainingSec: Math.max(0, target - elapsedSec),
        progress,
      },
      railNodes: [],
    };
  }

  const claimed = claimedMap(claimedSteps);
  let next: CampChronoProjection['next'] = null;
  let railNodes: MilestoneRailNode[] = [];

  if (kind === 'alcohol') {
    next = nextTierInfo(elapsedSec);
    railNodes =
      claimed.size > 0
        ? milestoneRailNodesForAlcoholFromClaims(elapsedSec, claimed, 5)
        : milestoneRailNodesFromClaimedSteps(tiersReached(elapsedSec), claimed, {
            label: alcoholStepLabel,
            maxNodes: 5,
          });
  } else if (kind === 'porn') {
    const n = pornNextStepInfo(elapsedSec);
    next = { label: n.label, remainingSec: n.remainingSec, progress: n.progress };
    railNodes =
      claimed.size > 0
        ? milestoneRailNodesFromClaimedSteps(stepsReached(elapsedSec), claimed, {
            label: vapeStepLabel,
            maxNodes: 5,
          })
        : stepsPending > 0
          ? milestoneRailNodes(elapsedSec, stepsPending, { maxNodes: 5 })
          : [];
  } else {
    const n = nextStepInfo(elapsedSec);
    next = { label: n.label, remainingSec: n.remainingSec, progress: n.progress };
    railNodes =
      claimed.size > 0
        ? milestoneRailNodesFromClaimedSteps(stepsReached(elapsedSec), claimed, {
            label: vapeStepLabel,
            maxNodes: 5,
          })
        : stepsPending > 0
          ? milestoneRailNodes(elapsedSec, stepsPending, { maxNodes: 5 })
          : [];
  }

  return { elapsedSec, timerLabel, next, railNodes };
}