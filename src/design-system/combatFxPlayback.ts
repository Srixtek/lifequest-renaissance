/** Empêche le rejeu des FX combat au remount React (useRef seul ne suffit pas). */
const playedTurnKeys = new Set<string>();
const MAX_KEYS = 96;

export function combatFxTurnKey(updatedAt: string, turnNumber: number): string {
  return `${updatedAt}|${turnNumber}`;
}

export function combatFxOutcomeKey(updatedAt: string, outcome: string): string {
  return `${updatedAt}|outcome|${outcome}`;
}

export function markCombatFxPlayed(key: string): boolean {
  if (playedTurnKeys.has(key)) return false;
  playedTurnKeys.add(key);
  if (playedTurnKeys.size > MAX_KEYS) {
    const drop = [...playedTurnKeys].slice(0, playedTurnKeys.size - MAX_KEYS + 16);
    for (const k of drop) playedTurnKeys.delete(k);
  }
  return true;
}

/** Tests uniquement */
export function resetCombatFxPlaybackForTests(): void {
  playedTurnKeys.clear();
}