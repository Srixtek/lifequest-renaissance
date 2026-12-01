import type { CombatFxPulse } from './combatEngine';

const FX_KINDS = new Set<CombatFxPulse['kind']>([
  'player_strike',
  'player_guard',
  'enemy_strike',
  'player_skill',
  'player_ultimate',
  'player_heal',
  'player_potion',
  'outcome_win',
  'outcome_lose',
]);

function normalizeFxPulse(fx: unknown): CombatFxPulse | null {
  if (!fx || typeof fx !== 'object') return null;
  const kind = (fx as CombatFxPulse).kind;
  if (!FX_KINDS.has(kind)) return null;
  const damage = (fx as CombatFxPulse).damage;
  const heal = (fx as CombatFxPulse).heal;
  return {
    kind,
    ...(typeof damage === 'number' ? { damage } : {}),
    ...(typeof heal === 'number' ? { heal } : {}),
  };
}

function normalizeFxSequence(raw: unknown): CombatFxPulse[] | null {
  if (!Array.isArray(raw)) return null;
  const seq = raw.map(normalizeFxPulse).filter((p): p is CombatFxPulse => p != null);
  return seq.length > 0 ? seq : null;
}

/** JSON stocké dans kingdom_combat.log_json — rétrocompatible avec un tableau de lignes. */
export function parseCombatLogJson(raw: string): {
  lines: string[];
  lastFx: CombatFxPulse | null;
  fxSequence: CombatFxPulse[] | null;
} {
  try {
    const parsed = JSON.parse(raw || '[]');
    if (Array.isArray(parsed)) {
      return { lines: parsed.map(String), lastFx: null, fxSequence: null };
    }
    if (parsed && typeof parsed === 'object' && Array.isArray((parsed as { lines?: unknown }).lines)) {
      const obj = parsed as { lines: unknown[]; lastFx?: unknown; fxSequence?: unknown };
      const fxSequence = normalizeFxSequence(obj.fxSequence);
      const lastFx = normalizeFxPulse(obj.lastFx) ?? (fxSequence?.length ? fxSequence[fxSequence.length - 1]! : null);
      return { lines: obj.lines.map(String), lastFx, fxSequence: fxSequence ?? (lastFx ? [lastFx] : null) };
    }
  } catch {
    /* garde-fou */
  }
  return { lines: [], lastFx: null, fxSequence: null };
}

export function serializeCombatLogJson(
  lines: string[],
  lastFx?: CombatFxPulse | null,
  fxSequence?: CombatFxPulse[] | null,
): string {
  const seq = fxSequence?.length ? fxSequence : lastFx ? [lastFx] : null;
  if (seq && seq.length) {
    const tail = seq[seq.length - 1]!;
    return JSON.stringify({ lines, lastFx: tail, fxSequence: seq });
  }
  return JSON.stringify(lines);
}