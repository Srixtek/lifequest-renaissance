import { PixelRatio, useWindowDimensions } from 'react-native';

/** Colonnes grille inventaire / forge selon largeur et préférence texte système. */
export function inventoryGridColumns(width: number, fontScale: number): number {
  const effective = width / Math.min(Math.max(fontScale, 1), 1.35);
  if (effective < 320) return 3;
  if (effective < 390) return 4;
  return 5;
}

export function useInventoryGridColumns(): number {
  const { width } = useWindowDimensions();
  return inventoryGridColumns(width, PixelRatio.getFontScale());
}