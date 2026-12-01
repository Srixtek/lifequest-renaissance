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

function normalizeFxPlayedKeys(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  return raw.map(String).filter(Boolean).slice(-64);
}

export function mergeFxPlayedKeys(existing: string[] | null | undefined, ...keys: string[]): string[] {
  const set = new Set(existing ?? []);
  for (const k of keys) {
    if (k) set.add(k);
  }
  return [...set].slice(-64);
}

/** JSON stocké dans kingdom_combat.log_json — rétrocompatible avec un tableau de lignes. */
export function parseCombatLogJson(raw: string): {
  lines: string[];
  lastFx: CombatFxPulse | null;
  fxSequence: CombatFxPulse[] | null;
  fxPlayedKeys: string[];
} {
  try {
    const parsed = JSON.parse(raw || '[]');
    if (Array.isArray(parsed)) {
      return { lines: parsed.map(String), lastFx: null, fxSequence: null, fxPlayedKeys: [] };
    }
    if (parsed && typeof parsed === 'object' && Array.isArray((parsed as { lines?: unknown }).lines)) {
      const obj = parsed as {
        lines: unknown[];
        lastFx?: unknown;
        fxSequence?: unknown;
        fxPlayedKeys?: unknown;
      };
      const fxSequence = normalizeFxSequence(obj.fxSequence);
      const lastFx = normalizeFxPulse(obj.lastFx) ?? (fxSequence?.length ? fxSequence[fxSequence.length - 1]! : null);
      return {
        lines: obj.lines.map(String),
        lastFx,
        fxSequence: fxSequence ?? (lastFx ? [lastFx] : null),
        fxPlayedKeys: normalizeFxPlayedKeys(obj.fxPlayedKeys),
      };
    }
  } catch {
    /* garde-fou */
  }
  return { lines: [], lastFx: null, fxSequence: null, fxPlayedKeys: [] };
}

export function serializeCombatLogJson(
  lines: string[],
  lastFx?: CombatFxPulse | null,
  fxSequence?: CombatFxPulse[] | null,
  fxPlayedKeys?: string[] | null,
): string {
  const seq = fxSequence?.length ? fxSequence : lastFx ? [lastFx] : null;
  const keys = fxPlayedKeys?.length ? fxPlayedKeys : null;
  if (seq && seq.length) {
    const tail = seq[seq.length - 1]!;
    return JSON.stringify({
      lines,
      lastFx: tail,
      fxSequence: seq,
      ...(keys ? { fxPlayedKeys: keys } : {}),
    });
  }
  if (keys?.length) {
    return JSON.stringify({ lines, fxPlayedKeys: keys });
  }
  return JSON.stringify(lines);
}