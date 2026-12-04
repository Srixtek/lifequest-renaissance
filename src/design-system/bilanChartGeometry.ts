/** Géométrie partagée BilanCharts — une seule source pour l’UI et les tests d’acceptation. */
export const BILAN_CHART_BAR_STEP = 16;
export const BILAN_CHART_LINE_STEP = 20;
export const BILAN_CHART_MIN_VIEW_WIDTH = 320;
export const BILAN_CHART_BAR_WIDTH = 12;
export const BILAN_CHART_BAR_INSET = 2;
export const BILAN_CHART_LINE_INSET = 10;

export function bilanChartBarX(index: number): number {
  return index * BILAN_CHART_BAR_STEP + BILAN_CHART_BAR_INSET;
}

export function bilanChartLineX(index: number): number {
  return index * BILAN_CHART_LINE_STEP + BILAN_CHART_LINE_INSET;
}

export function bilanChartViewWidth(pointCount: number, mode: 'bar' | 'line'): number {
  const step = mode === 'bar' ? BILAN_CHART_BAR_STEP : BILAN_CHART_LINE_STEP;
  return Math.max(pointCount * step, BILAN_CHART_MIN_VIEW_WIDTH);
}