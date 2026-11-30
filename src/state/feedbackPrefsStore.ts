import { create } from 'zustand';
import type { Db } from '../data/db/client';
import * as settingsRepo from '../data/db/repositories/settingsRepo';

export const SOUND_PREFS_KEY = 'fx_sound_enabled';
export const VIBRATION_PREFS_KEY = 'fx_vibration_enabled';
export const VISUAL_FX_PREFS_KEY = 'fx_visual_enabled';

type State = {
  soundEnabled: boolean;
  vibrationEnabled: boolean;
  visualFxEnabled: boolean;
  hydrated: boolean;
  hydrate: (db: Db) => Promise<void>;
  setSound: (db: Db, on: boolean) => Promise<void>;
  setVibration: (db: Db, on: boolean) => Promise<void>;
  setVisualFx: (db: Db, on: boolean) => Promise<void>;
};

function parseBool(raw: string | null, fallback: boolean): boolean {
  if (raw == null) return fallback;
  return raw === '1' || raw === 'true';
}

export const useFeedbackPrefsStore = create<State>((set) => ({
  soundEnabled: true,
  vibrationEnabled: true,
  visualFxEnabled: true,
  hydrated: false,
  async hydrate(db) {
    const [sound, vib, fx] = await Promise.all([
      settingsRepo.getSetting(db, SOUND_PREFS_KEY),
      settingsRepo.getSetting(db, VIBRATION_PREFS_KEY),
      settingsRepo.getSetting(db, VISUAL_FX_PREFS_KEY),
    ]);
    set({
      soundEnabled: parseBool(sound, true),
      vibrationEnabled: parseBool(vib, true),
      visualFxEnabled: parseBool(fx, true),
      hydrated: true,
    });
  },
  async setSound(db, on) {
    await settingsRepo.setSetting(db, SOUND_PREFS_KEY, on ? '1' : '0');
    set({ soundEnabled: on });
  },
  async setVibration(db, on) {
    await settingsRepo.setSetting(db, VIBRATION_PREFS_KEY, on ? '1' : '0');
    set({ vibrationEnabled: on });
  },
  async setVisualFx(db, on) {
    await settingsRepo.setSetting(db, VISUAL_FX_PREFS_KEY, on ? '1' : '0');
    set({ visualFxEnabled: on });
  },
}));