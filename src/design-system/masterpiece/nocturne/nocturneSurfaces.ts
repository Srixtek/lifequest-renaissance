import type { MasterpieceSemanticTokens } from '../semanticTokens';

/** Assombrit légèrement le canvas pour l’effet « cabinet nocturne ». */
export function nocturneCanvasColor(hex: string): string {
  const n = hex.replace('#', '');
  if (n.length !== 6) return hex;
  const r = parseInt(n.slice(0, 2), 16);
  const g = parseInt(n.slice(2, 4), 16);
  const b = parseInt(n.slice(4, 6), 16);
  const mix = (c: number) => Math.round(c * 0.82);
  const toHex = (c: number) => c.toString(16).padStart(2, '0');
  return `#${toHex(mix(r))}${toHex(mix(g))}${toHex(mix(b))}`;
}

export function nocturneCardElevation(semantic: MasterpieceSemanticTokens) {
  return {
    backgroundColor: semantic.surface.card,
    borderWidth: 1,
    borderColor: semantic.border.subtle,
    borderLeftWidth: 1,
    shadowColor: '#000000',
    shadowOpacity: 0.22,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 3 },
    elevation: 4,
  } as const;
}