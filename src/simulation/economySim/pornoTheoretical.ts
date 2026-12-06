import { PORN_STEP_GOLD, PORN_STEP_SEC, stepsReached } from '../../domain/rules/pornMain';
import { allocateSharedGoldClaim, computeSharedGoldGrant } from '../../domain/services/goldDailyCap';

/** Or théorique paliers 30 min sur une session continue (sans plafond). */
export function pornoNominalGoldForDurationSec(durationSec: number): number {
  return stepsReached(durationSec) * PORN_STEP_GOLD;
}

/** Or effectivement crédité avec plafond partagé B (journée isolée). */
export function pornoCreditedWithSharedCap(durationSec: number, earnedBefore = 0): number {
  const n = stepsReached(durationSec);
  const steps = Array.from({ length: n }, (_, i) => i + 1);
  const alloc = allocateSharedGoldClaim([], steps, PORN_STEP_GOLD, earnedBefore);
  return alloc.granted;
}

export function porno24hComparison() {
  const sec = 24 * 3600;
  const nominal = pornoNominalGoldForDurationSec(sec);
  const credited = pornoCreditedWithSharedCap(sec, 0);
  const steps = stepsReached(sec);
  return {
    durationSec: sec,
    stepSec: PORN_STEP_SEC,
    stepGold: PORN_STEP_GOLD,
    stepsReached: steps,
    nominalGold: nominal,
    creditedGoldDayStart: credited,
    note: 'Records non inclus ; stratégie retenue = plafond partagé progressif',
  };
}

/** Hypothèse B espacée : 1 palier équivalent / 6 h (présentation, sans implémentation tracker). */
export function pornoHypothesisSpaced6h(durationSec: number): number {
  const blocks = Math.floor(durationSec / (6 * 3600));
  let earned = 0;
  let granted = 0;
  for (let i = 0; i < blocks; i++) {
    const g = computeSharedGoldGrant(PORN_STEP_GOLD, earned);
    granted += g;
    earned += g;
  }
  return granted;
}