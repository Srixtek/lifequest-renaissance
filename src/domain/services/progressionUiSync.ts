/** Évite la dépendance circulaire services ↔ appStore tout en synchronisant l'UI économique. */
let syncEconomyHook: (() => Promise<void> | void) | null = null;
let syncRunning = false;
let syncQueued = false;

export function registerProgressionEconomySync(fn: () => Promise<void> | void): void {
  syncEconomyHook = fn;
}

/** Sync sérielisée — évite écrasements stale entre refreshes concurrents. */
export function requestProgressionEconomySync(): void {
  if (!syncEconomyHook) return;
  syncQueued = true;
  void drainProgressionEconomySync();
}

async function drainProgressionEconomySync(): Promise<void> {
  if (syncRunning) return;
  syncRunning = true;
  try {
    while (syncQueued) {
      syncQueued = false;
      try {
        await syncEconomyHook?.();
      } catch (err) {
        console.warn('[progressionUiSync] refreshEconomy failed', err);
      }
    }
  } finally {
    syncRunning = false;
    if (syncQueued) void drainProgressionEconomySync();
  }
}