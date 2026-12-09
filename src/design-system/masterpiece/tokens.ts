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

export const masterpieceElevation = {
  cardRadius: radius.lg,
  chipRadius: radius.pill,
  surfaceBorderWidth: 1,
} as const;