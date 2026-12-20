import type { MasterpieceSemanticTokens } from '../semanticTokens';

/** Cibles DA « Les Hautes Terres » (prototype Nocturne) — blend sur les 6 thèmes, sans écraser les couleurs catégorie. */
export const HAUTES_TERRES_NOCTURNE = {
  canvas: '#09181e',
  elevated: '#0e2026',
  card: '#12252b',
  textPrimary: '#eff6f0',
  textSecondary: '#a4b9b8',
  reward: '#f6d395',
  lineSubtle: '#ffffff13',
} as const;

function parseHex(hex: string): [number, number, number] | null {
  const n = hex.replace('#', '');
  if (n.length !== 6) return null;
  return [parseInt(n.slice(0, 2), 16), parseInt(n.slice(2, 4), 16), parseInt(n.slice(4, 6), 16)];
}

function toHex(c: number): string {
  return Math.round(Math.min(255, Math.max(0, c)))
    .toString(16)
    .padStart(2, '0');
}

/** Mélange linéaire vers une cible DA (poids 0 = source, 1 = cible). */
export function mixToward(source: string, target: string, weight: number): string {
  const w = Math.min(1, Math.max(0, weight));
  const a = parseHex(source);
  const b = parseHex(target);
  if (!a || !b) return source;
  return `#${toHex(a[0] + (b[0] - a[0]) * w)}${toHex(a[1] + (b[1] - a[1]) * w)}${toHex(a[2] + (b[2] - a[2]) * w)}`;
}

export function applyHautesTerresNocturneSemantic(
  base: MasterpieceSemanticTokens,
): MasterpieceSemanticTokens {
  return {
    ...base,
    surface: {
      ...base.surface,
      canvas: mixToward(base.surface.canvas, HAUTES_TERRES_NOCTURNE.canvas, 0.78),
      elevated: mixToward(base.surface.elevated, HAUTES_TERRES_NOCTURNE.elevated, 0.72),
      card: mixToward(base.surface.card, HAUTES_TERRES_NOCTURNE.card, 0.7),
      cardHighlight: mixToward(base.surface.cardHighlight, HAUTES_TERRES_NOCTURNE.card, 0.55),
      inset: mixToward(base.surface.inset, HAUTES_TERRES_NOCTURNE.elevated, 0.45),
    },
    text: {
      primary: mixToward(base.text.primary, HAUTES_TERRES_NOCTURNE.textPrimary, 0.42),
      secondary: mixToward(base.text.secondary, HAUTES_TERRES_NOCTURNE.textSecondary, 0.5),
      onAccent: base.text.onAccent,
    },
    accent: {
      ...base.accent,
      reward: mixToward(base.accent.reward, HAUTES_TERRES_NOCTURNE.reward, 0.58),
      rewardBright: mixToward(base.accent.rewardBright, HAUTES_TERRES_NOCTURNE.reward, 0.52),
      interactive: mixToward(base.accent.interactive, HAUTES_TERRES_NOCTURNE.reward, 0.35),
    },
    border: {
      subtle: HAUTES_TERRES_NOCTURNE.lineSubtle,
      strong: mixToward(base.border.strong, HAUTES_TERRES_NOCTURNE.lineSubtle, 0.55),
      focus: mixToward(base.border.focus, HAUTES_TERRES_NOCTURNE.reward, 0.4),
    },
    chart: {
      ...base.chart,
      gradientStart: mixToward(base.chart.gradientStart, HAUTES_TERRES_NOCTURNE.card, 0.5),
      gradientEnd: mixToward(base.chart.gradientEnd, HAUTES_TERRES_NOCTURNE.canvas, 0.45),
    },
  };
}