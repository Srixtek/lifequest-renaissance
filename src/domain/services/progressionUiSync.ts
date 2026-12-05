/** Évite la dépendance circulaire services ↔ appStore tout en synchronisant l'UI économique. */
let syncEconomyHook: (() => void) | null = null;

export function registerProgressionEconomySync(fn: () => void): void {
  syncEconomyHook = fn;
}

export function requestProgressionEconomySync(): void {
  syncEconomyHook?.();
}