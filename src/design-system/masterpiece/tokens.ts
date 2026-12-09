import { spacing, radius } from '../theme';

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