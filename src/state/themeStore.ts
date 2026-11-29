import { create } from 'zustand';
import { getDb } from '../data/db/client';
import * as settingsRepo from '../data/db/repositories/settingsRepo';
import {
  DEFAULT_THEME_ID,
  getThemeColors,
  isThemeId,
  type ThemeColors,
  type ThemeId,
} from '../design-system/themePalettes';

type ThemeState = {
  themeId: ThemeId;
  hydrated: boolean;
  colors: ThemeColors;
  hydrate: () => Promise<void>;
  setTheme: (id: ThemeId) => Promise<void>;
  resetTheme: () => Promise<void>;
};

function paletteFor(id: ThemeId): ThemeColors {
  return getThemeColors(id);
}

export const useThemeStore = create<ThemeState>((set, get) => ({
  themeId: DEFAULT_THEME_ID,
  hydrated: false,
  colors: paletteFor(DEFAULT_THEME_ID),
  hydrate: async () => {
    try {
      const db = await getDb();
      const raw = await settingsRepo.getUiThemeId(db);
      const themeId = isThemeId(raw) ? raw : DEFAULT_THEME_ID;
      set({ themeId, colors: paletteFor(themeId), hydrated: true });
    } catch {
      set({ themeId: DEFAULT_THEME_ID, colors: paletteFor(DEFAULT_THEME_ID), hydrated: true });
    }
  },
  setTheme: async (id) => {
    const themeId = isThemeId(id) ? id : DEFAULT_THEME_ID;
    set({ themeId, colors: paletteFor(themeId) });
    try {
      const db = await getDb();
      await settingsRepo.setUiThemeId(db, themeId);
    } catch {
      /* offline / tests */
    }
  },
  resetTheme: async () => {
    await get().setTheme(DEFAULT_THEME_ID);
  },
}));