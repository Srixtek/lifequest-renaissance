import { spacing, radius } from '../theme';
import type { ThemeId } from '../themePalettes';

/** 6 thèmes Lifestyle — référence captures M1 / H. */
export const MASTERPIECE_THEME_IDS: ThemeId[] = [
  'emeraude',
  'saphir',
  'rubis',
  'obsidienne',
  'amethyste',
  'ambre',
];

/** Rythme vertical MASTERPIECE (M1) — marges sémantiques unifiées. */
export const masterpieceRhythm = {
  screenPaddingH: spacing.md,
  sectionGap: spacing.lg,
  cardGap: spacing.sm,
  inlineGap: spacing.xs,
} as const;

/** Rythme prototype Les Hautes Terres (17px / gap 10 / rayon 18). */
export const hautesTerresRhythm = {
  screenPaddingH: 17,
  sectionGap: 19,
  cardGap: spacing.sm,
  inlineGap: 10,
} as const;

export function masterpieceRhythmForDa(variant: 'atelier' | 'nocturne') {
  return variant === 'nocturne' ? hautesTerresRhythm : masterpieceRhythm;
}

export const masterpieceElevation = {
  cardRadius: radius.lg,
  chipRadius: radius.pill,
  surfaceBorderWidth: 1,
} as const;

export const hautesTerresElevation = {
  cardRadius: 18,
  chipRadius: radius.pill,
  surfaceBorderWidth: 1,
} as const;

export function masterpieceElevationForDa(variant: 'atelier' | 'nocturne') {
  return variant === 'nocturne' ? hautesTerresElevation : masterpieceElevation;
}