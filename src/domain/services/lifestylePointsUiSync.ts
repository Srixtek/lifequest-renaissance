/** Sync en-tête points motivation sans dépendance circulaire appStore ↔ services. */
let syncHook: (() => Promise<void> | void) | null = null;
let running = false;
let queued = false;

export function registerLifestylePointsSync(fn: () => Promise<void> | void): void {
  syncHook = fn;
}

export function requestLifestylePointsSync(): void {
  if (!syncHook) return;
  queued = true;
  void drain();
}

async function drain(): Promise<void> {
  if (running) return;
  running = true;
  try {
    while (queued) {
      queued = false;
      try {
        await syncHook?.();
      } catch (err) {
        console.warn('[lifestylePointsUiSync]', err);
      }
    }
  } finally {
    running = false;
    if (queued) void drain();
  }
}