/**
 * Comparaisons de stratégies de plafond (V1-11E) — même barème nominal, politiques d'allocation différentes.
 * La stratégie retenue en prod est {@link strategyB_progressiveShared} (= goldDailyCap actuel).
 */
import { computeSharedGoldGrant, SHARED_DAILY_GOLD_CAP } from '../services/goldDailyCap';

export type CapStrategyId =
  | 'A_hard_stop'
  | 'B_progressive_shared'
  | 'C_per_source_soft'
  | 'D_finite_absolute_max';

/** Hypothèse simulation : total or partagé plafonné au-delà de B (prod = B). */
export const FINITE_ABSOLUTE_DAILY_GOLD_MAX = 80;

export type CapStrategyDayResult = {
  strategy: CapStrategyId;
  dayIndex: number;
  nominalRequested: number;
  credited: number;
  earnedAfter: number;
};

/** A — au-delà de 50 or : 0 (ancienne référence stricte). */
export function strategyA_hardStop(configured: number, earnedToday: number): number {
  const room = SHARED_DAILY_GOLD_CAP - earnedToday;
  if (room <= 0) return 0;
  return Math.min(configured, room);
}

/** B — courbe actuelle V1-06J. */
export function strategyB_progressiveShared(configured: number, earnedToday: number): number {
  return computeSharedGoldGrant(configured, earnedToday);
}

/** C — sous-cap par source (20 or) puis global 50 (hypothèse de simulation). */
const PER_SOURCE_SOFT = 20;

export function strategyC_perSourceSoft(
  configured: number,
  earnedToday: number,
  earnedThisSourceToday: number,
): number {
  const roomSource = PER_SOURCE_SOFT - earnedThisSourceToday;
  const roomGlobal = SHARED_DAILY_GOLD_CAP - earnedToday;
  if (roomGlobal <= 0) return 0;
  const capped = Math.min(configured, Math.max(0, roomSource), Math.max(0, roomGlobal));
  return capped;
}

/** D — courbe B puis borne dure journalière (comparaison R2, non activée en prod). */
export function strategyD_finiteAbsoluteMax(configured: number, earnedToday: number): number {
  const grant = strategyB_progressiveShared(configured, earnedToday);
  if (earnedToday >= FINITE_ABSOLUTE_DAILY_GOLD_MAX) return 0;
  return Math.min(grant, FINITE_ABSOLUTE_DAILY_GOLD_MAX - earnedToday);
}

/** Simule une journée de N actions identiques (nominal `unitGold`). */
export function simulateCapDay(
  strategy: CapStrategyId,
  actions: number,
  unitGold: number,
): { totalNominal: number; totalCredited: number; steps: CapStrategyDayResult[] } {
  let earned = 0;
  let sourceEarned = 0;
  const steps: CapStrategyDayResult[] = [];
  for (let i = 0; i < actions; i++) {
    let grant = 0;
    if (strategy === 'A_hard_stop') grant = strategyA_hardStop(unitGold, earned);
    else if (strategy === 'B_progressive_shared') grant = strategyB_progressiveShared(unitGold, earned);
    else if (strategy === 'D_finite_absolute_max') grant = strategyD_finiteAbsoluteMax(unitGold, earned);
    else grant = strategyC_perSourceSoft(unitGold, earned, sourceEarned);
    steps.push({
      strategy,
      dayIndex: i,
      nominalRequested: unitGold,
      credited: grant,
      earnedAfter: earned + grant,
    });
    earned += grant;
    sourceEarned += grant;
  }
  return { totalNominal: actions * unitGold, totalCredited: earned, steps };
}

export function compareCapStrategiesForProfile(actionsPerDay: number, unitGold: number, days: number) {
  const strategies: CapStrategyId[] = [
    'A_hard_stop',
    'B_progressive_shared',
    'C_per_source_soft',
    'D_finite_absolute_max',
  ];
  return strategies.map((strategy) => {
    let totalNominal = 0;
    let totalCredited = 0;
    for (let d = 0; d < days; d++) {
      const day = simulateCapDay(strategy, actionsPerDay, unitGold);
      totalNominal += day.totalNominal;
      totalCredited += day.totalCredited;
    }
    return { strategy, days, actionsPerDay, unitGold, totalNominal, totalCredited };
  });
}