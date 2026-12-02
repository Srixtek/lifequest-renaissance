import type { BilanDayVisual } from '@/src/domain/services/bilanAnalyticsService';

/** Libellés FR pour l’accessibilité — l’état du jour ne repose pas sur la couleur seule. */
export const BILAN_DAY_VISUAL_A11Y: Record<BilanDayVisual, string> = {
  future: 'jour à venir',
  unknown: 'sans donnée',
  success: 'réussi',
  partial: 'partiel',
  fail: 'échec',
  paused: 'pause',
  neutral: 'neutre',
  observation: 'observation',
};

export function bilanDayAccessibilityLabel(localDate: string, visual: BilanDayVisual, isToday: boolean, isSelected: boolean): string {
  const parts = [localDate, BILAN_DAY_VISUAL_A11Y[visual]];
  if (isToday) parts.push('aujourd’hui');
  if (isSelected) parts.push('sélectionné');
  return parts.join(' · ');
}