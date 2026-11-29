import { useMemo } from 'react';
import { StyleSheet, type ImageStyle, type TextStyle, type ViewStyle } from 'react-native';
import { DEFAULT_THEME_ID, getThemeColors, THEME_PALETTES, type ThemeColors, type ThemeId } from './themePalettes';
import { useThemeStore } from '../state/themeStore';

export {
  DEFAULT_THEME_ID,
  getThemeColors,
  isThemeId,
  THEME_CATALOG,
  THEME_PALETTES,
  type ThemeColors,
  type ThemeId,
} from './themePalettes';

export const colors: ThemeColors = { ...THEME_PALETTES[DEFAULT_THEME_ID] };

export function syncLegacyColors(palette: ThemeColors): void {
  Object.assign(colors, palette);
}

export function useColors(): ThemeColors {
  return useThemeStore((s) => s.colors);
}

export function useThemeId(): ThemeId {
  return useThemeStore((s) => s.themeId);
}

type NamedStyles<T> = { [P in keyof T]: ViewStyle | TextStyle | ImageStyle };

export function useThemedStyles<T extends NamedStyles<T>>(factory: (c: ThemeColors) => T): T {
  const themeId = useThemeStore((s) => s.themeId);
  return useMemo(() => StyleSheet.create(factory(getThemeColors(themeId))), [themeId, factory]);
}

export const spacing = { xs: 4, sm: 8, md: 16, lg: 24, xl: 32, xxl: 48 };

export const radius = { sm: 8, md: 12, lg: 16, xl: 20, pill: 999 };

export const typography = {
  brand: { fontSize: 34, fontWeight: '700' as const, letterSpacing: 0.5 },
  hero: { fontSize: 28, fontWeight: '700' as const, letterSpacing: 0.3 },
  title: { fontSize: 22, fontWeight: '700' as const },
  subtitle: { fontSize: 17, fontWeight: '600' as const, lineHeight: 22 },
  body: { fontSize: 16, fontWeight: '400' as const, lineHeight: 24 },
  caption: { fontSize: 13, fontWeight: '400' as const, lineHeight: 18 },
  label: {
    fontSize: 11,
    fontWeight: '700' as const,
    letterSpacing: 0.8,
    textTransform: 'uppercase' as const,
  },
  timer: { fontSize: 48, fontWeight: '700' as const, letterSpacing: 1 },
};

export const touchTarget = { minHeight: 48, minWidth: 48 };