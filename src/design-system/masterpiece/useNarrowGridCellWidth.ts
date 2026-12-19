import { useWindowDimensions } from 'react-native';

/** Sur petits viewports (ex. émulateur smoke 320×640), une colonne pleine largeur. */
export function useNarrowGridCellWidth(widePercent: `${number}%` = '48%'): `${number}%` {
  const { width } = useWindowDimensions();
  return width < 380 ? '100%' : widePercent;
}