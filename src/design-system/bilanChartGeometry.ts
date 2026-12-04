/** Géométrie partagée BilanCharts — une seule source pour l’UI et les tests d’acceptation. */
export const BILAN_CHART_BAR_STEP = 16;
export const BILAN_CHART_LINE_STEP = 20;
export const BILAN_CHART_MIN_VIEW_WIDTH = 320;
export const BILAN_CHART_BAR_WIDTH = 12;
export const BILAN_CHART_BAR_INSET = 2;
export const BILAN_CHART_LINE_INSET = 10;
export const BILAN_CHART_LINE_DOT_RADIUS = 3;

export function bilanChartViewWidth(pointCount: number, mode: 'bar' | 'line'): number {
  const step = mode === 'bar' ? BILAN_CHART_BAR_STEP : BILAN_CHART_LINE_STEP;
  return Math.max(pointCount * step, BILAN_CHART_MIN_VIEW_WIDTH);
}

/** Largeur de barre adaptée au nombre de points dans la viewBox. */
export function bilanChartBarWidth(pointCount: number): number {
  if (pointCount <= 0) return BILAN_CHART_BAR_WIDTH;
  if (pointCount === 1) return BILAN_CHART_BAR_WIDTH;
  const w = bilanChartViewWidth(pointCount, 'bar');
  const slot = (w - 2 * BILAN_CHART_BAR_INSET) / pointCount;
  return Math.max(4, Math.min(BILAN_CHART_BAR_WIDTH, Math.floor(slot * 0.65)));
}

/** Position X gauche de la barre : répartition sur la largeur utile (bords inclus pour n ≥ 2). */
export function bilanChartBarX(index: number, pointCount: number): number {
  const w = bilanChartViewWidth(pointCount, 'bar');
  const barW = bilanChartBarWidth(pointCount);
  if (pointCount <= 1) return BILAN_CHART_BAR_INSET;
  const track = Math.max(0, w - 2 * BILAN_CHART_BAR_INSET - barW);
  return BILAN_CHART_BAR_INSET + (index / (pointCount - 1)) * track;
}

/** Position X du point courbe (centre du disque). */
export function bilanChartLineX(index: number, pointCount: number): number {
  const w = bilanChartViewWidth(pointCount, 'line');
  if (pointCount <= 1) return BILAN_CHART_LINE_INSET;
  const track = Math.max(0, w - 2 * BILAN_CHART_LINE_INSET);
  return BILAN_CHART_LINE_INSET + (index / (pointCount - 1)) * track;
}