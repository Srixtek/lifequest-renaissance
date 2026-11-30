import type { CombatFxPulse } from './combatEngine';

/** JSON stocké dans kingdom_combat.log_json — rétrocompatible avec un tableau de lignes. */
export function parseCombatLogJson(raw: string): { lines: string[]; lastFx: CombatFxPulse | null } {
  try {
    const parsed = JSON.parse(raw || '[]');
    if (Array.isArray(parsed)) {
      return { lines: parsed.map(String), lastFx: null };
    }
    if (parsed && typeof parsed === 'object' && Array.isArray((parsed as { lines?: unknown }).lines)) {
      const obj = parsed as { lines: unknown[]; lastFx?: CombatFxPulse | null };
      const fx = obj.lastFx;
      const lastFx =
        fx &&
        (fx.kind === 'player_strike' || fx.kind === 'player_guard' || fx.kind === 'enemy_strike')
          ? { kind: fx.kind, ...(typeof fx.damage === 'number' ? { damage: fx.damage } : {}) }
          : null;
      return { lines: obj.lines.map(String), lastFx };
    }
  } catch {
    /* garde-fou */
  }
  return { lines: [], lastFx: null };
}

export function serializeCombatLogJson(lines: string[], lastFx?: CombatFxPulse | null): string {
  if (lastFx) {
    return JSON.stringify({ lines, lastFx });
  }
  return JSON.stringify(lines);
}