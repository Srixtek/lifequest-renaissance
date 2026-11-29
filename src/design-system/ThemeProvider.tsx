import React, { useEffect } from 'react';
import { useThemeStore } from '../state/themeStore';
import { syncLegacyColors } from './theme';

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const hydrate = useThemeStore((s) => s.hydrate);
  const colors = useThemeStore((s) => s.colors);

  useEffect(() => {
    void hydrate();
  }, [hydrate]);

  useEffect(() => {
    syncLegacyColors(colors);
  }, [colors]);

  return <>{children}</>;
}