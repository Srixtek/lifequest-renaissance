import { create } from 'zustand';
import { getDb } from '../data/db/client';
import { isAndroidInternalQaBuild } from '../data/db/dbIdentity';
import { ensureAndroidInternalQaSeed } from '../qa/androidInternalQaSeed';
import * as profileRepo from '../data/db/repositories/profileRepo';
import * as goalRepo from '../data/db/repositories/goalRepo';
import * as rpgRepo from '../data/db/repositories/rpgRepo';
import * as xpRepo from '../data/db/repositories/xpRepo';
import type { CharacterProgress, GoalDefinition, Profile, TrackingEvent } from '../domain/models/types';
import { localDateWithDayStart } from '../domain/rules/dates';
import { reconcileAllHabitProjectionsFromTrackers } from '../domain/services/habitTrackerProjectionService';
import { runDailyAutoBackupIfDue, runWeeklyAutoBackupIfDue } from '../domain/services/autoBackupService';
import {
  loadEconomySnapshot,
  reconcileProgressionOnStartup,
} from '../domain/services/progressionIntegrityService';
import { registerProgressionEconomySync } from '../domain/services/progressionUiSync';
import { registerLifestylePointsSync } from '../domain/services/lifestylePointsUiSync';
import { getLifestylePointsTotal } from '../domain/services/lifestylePointsService';
import { LIFESTYLE_PRODUCT } from '../config/lifestyleProduct';
import { resumePendingRestoreIfAny } from '../domain/services/restoreProtocolService';
import { scheduleLifestyleAchievementEvaluation } from '../domain/services/lifestyleAchievementEvalSchedule';
import { wasVoluntaryReset } from '../domain/services/lifestyleDataResetService';
import { useThemeStore } from './themeStore';

interface AppState {
  ready: boolean;
  /** Journal restore illisible — pas de reconcile / backup / refresh métier. */
  recoveryBlocked: boolean;
  recoveryMessage: string | null;
  profile: Profile | null;
  goals: GoalDefinition[];
  character: CharacterProgress | null;
  goldBalance: number;
  shardBalance: number;
  lifestylePointsTotal: number;
  today: string;
  todayTracking: Record<string, TrackingEvent | null>;
  bootstrap: () => Promise<void>;
  refresh: () => Promise<void>;
  /** Or / éclats / niveau uniquement — sans recharger tous les objectifs. */
  refreshEconomy: () => Promise<void>;
  /** Après réinitialisation volontaire — vide le cache Zustand sans réinjecter de seed. */
  clearAfterVoluntaryReset: () => void;
}

let economyRefreshSeq = 0;

/** Invalide les refresh / refreshEconomy en vol (ex. reset volontaire). */
export function invalidateStaleEconomyRefresh(): void {
  economyRefreshSeq += 1;
}

export const useAppStore = create<AppState>((set, get) => ({
  ready: false,
  recoveryBlocked: false,
  recoveryMessage: null,
  profile: null,
  goals: [],
  character: null,
  goldBalance: 0,
  shardBalance: 0,
  lifestylePointsTotal: 0,
  today: localDateWithDayStart(new Date(), 4),
  todayTracking: {},
  bootstrap: async () => {
    const db = await getDb();
    const restoreResume = await resumePendingRestoreIfAny(db);
    if (restoreResume.resumed && restoreResume.message) {
      console.warn('[backup]', restoreResume.message);
    }
    await useThemeStore.getState().hydrate();
    if (restoreResume.corruptJournal) {
      const msg =
        restoreResume.message ??
        'Journal de restauration illisible — exportez une sauvegarde manuelle avant toute action.';
      console.error('[backup]', msg);
      set({ ready: true, recoveryBlocked: true, recoveryMessage: msg });
      return;
    }
    if (isAndroidInternalQaBuild() && !(await wasVoluntaryReset(db))) {
      await ensureAndroidInternalQaSeed(undefined, db);
    }
    await reconcileProgressionOnStartup(db);
    await reconcileAllHabitProjectionsFromTrackers(db);
    await runDailyAutoBackupIfDue(db);
    await runWeeklyAutoBackupIfDue(db);
    await get().refresh();
    set({ ready: true });
  },
  refreshEconomy: async () => {
    const seq = ++economyRefreshSeq;
    const db = await getDb();
    const snap = await loadEconomySnapshot(db);
    if (seq !== economyRefreshSeq) return;
    const lifestylePointsTotal = LIFESTYLE_PRODUCT ? await getLifestylePointsTotal(db) : 0;
    set({
      character: snap.character,
      goldBalance: snap.goldBalance,
      shardBalance: snap.shardBalance,
      lifestylePointsTotal,
    });
  },
  refresh: async () => {
    const seq = ++economyRefreshSeq;
    const db = await getDb();
    const profile = await profileRepo.getProfile(db);
    const goals = await goalRepo.listGoals(db);
    const snap = await loadEconomySnapshot(db);
    const character = snap.character;
    const today = localDateWithDayStart(new Date(), profile?.dayStartHour ?? 4, profile?.timezone);
    const todayTracking: Record<string, TrackingEvent | null> = {};
    for (const g of goals) {
      todayTracking[g.id] = await goalRepo.getTracking(db, g.id, today);
    }
    const lifestylePointsTotal = LIFESTYLE_PRODUCT ? await getLifestylePointsTotal(db) : 0;
    if (seq !== economyRefreshSeq) return;
    set({
      profile,
      goals,
      character,
      goldBalance: snap.goldBalance,
      shardBalance: snap.shardBalance,
      lifestylePointsTotal,
      today,
      todayTracking,
    });
    if (LIFESTYLE_PRODUCT) {
      scheduleLifestyleAchievementEvaluation(db);
    }
  },
  clearAfterVoluntaryReset: () => {
    invalidateStaleEconomyRefresh();
    set({
      profile: null,
      goals: [],
      character: null,
      goldBalance: 0,
      shardBalance: 0,
      lifestylePointsTotal: 0,
      today: localDateWithDayStart(new Date(), 4),
      todayTracking: {},
      recoveryBlocked: false,
      recoveryMessage: null,
    });
  },
}));

registerProgressionEconomySync(() => useAppStore.getState().refreshEconomy());
registerLifestylePointsSync(() => useAppStore.getState().refreshEconomy());
