import type { TextStyle } from 'react-native';
import { typography } from '../../theme';

/** Chiffres KPI tabular nums (Lumière atelier). */
export function atelierKpiValueStyle(baseColor: string): TextStyle {
  return {
    ...typography.subtitle,
    fontWeight: '800',
    color: baseColor,
    fontVariant: ['tabular-nums'],
  };
}