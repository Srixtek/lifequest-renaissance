import type { Db } from '../../data/db/client';
import { evaluateLifestyleAchievements } from './lifestyleAchievementService';

const DEBOUNCE_MS = 4_000;
let timer: ReturnType<typeof setTimeout> | null = null;
let inFlight: Promise<void> | null = null;

/** Évite un recalcul complet des succès à chaque refresh / tick chrono. */
export function scheduleLifestyleAchievementEvaluation(db: Db): void {
  if (timer) clearTimeout(timer);
  timer = setTimeout(() => {
    timer = null;
    if (inFlight) return;
    inFlight = evaluateLifestyleAchievements(db)
      .then(() => undefined)
      .catch((err) => {
        console.warn('[lifestyleAchievementEval]', err);
      })
      .finally(() => {
        inFlight = null;
      });
  }, DEBOUNCE_MS);
}

export async function flushLifestyleAchievementEvaluation(db: Db): Promise<void> {
  if (timer) {
    clearTimeout(timer);
    timer = null;
  }
  if (inFlight) {
    await inFlight;
    return;
  }
  await evaluateLifestyleAchievements(db);
}