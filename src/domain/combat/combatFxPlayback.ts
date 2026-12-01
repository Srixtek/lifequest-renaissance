/** Empêche le rejeu des FX combat au remount / redémarrage (Set mémoire + clés persistées log_json). */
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

/** Recharge les clés déjà jouées depuis SQLite (log_json) avant paint du panneau. */
export function seedCombatFxPlayedKeys(keys: string[] | null | undefined): void {
  if (!keys?.length) return;
  for (const k of keys) playedTurnKeys.add(k);
}

/** Tests uniquement */
export function resetCombatFxPlaybackForTests(): void {
  playedTurnKeys.clear();
}