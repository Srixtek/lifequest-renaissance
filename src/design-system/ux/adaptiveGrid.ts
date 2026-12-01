import { useCallback, useState } from 'react';
import { PixelRatio, useWindowDimensions } from 'react-native';

/** Colonnes grille inventaire / forge selon largeur et préférence texte système. */
export function inventoryGridColumns(width: number, fontScale: number): number {
  const effective = width / Math.min(Math.max(fontScale, 1), 1.35);
  if (effective < 260) return 2;
  if (effective < 320) return 3;
  if (effective < 390) return 4;
  return 5;
}

export function useInventoryGridColumns(): number {
  const { width } = useWindowDimensions();
  return inventoryGridColumns(width, PixelRatio.getFontScale());
}

/** Mesure la largeur du conteneur parent (panel) plutôt que l’écran entier. */
export function useContainerGridColumns(): {
  columns: number;
  onGridLayout: (width: number) => void;
} {
  const fontScale = PixelRatio.getFontScale();
  const [containerWidth, setContainerWidth] = useState(0);
  const fallback = useWindowDimensions().width - 48;
  const measured = containerWidth > 0 ? containerWidth : fallback;
  const columns = inventoryGridColumns(measured, fontScale);
  const onGridLayout = useCallback((width: number) => {
    const w = Math.round(width);
    if (w > 0) setContainerWidth(w);
  }, []);
  return { columns, onGridLayout };
}