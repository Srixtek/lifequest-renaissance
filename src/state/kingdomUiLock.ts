/** Verrou UI partagé royaume : forge, bâtiments, combat (évite double sync). */
let locked = false;

export const kingdomUiLock = {
  isLocked(): boolean {
    return locked;
  },
  tryAcquire(): boolean {
    if (locked) return false;
    locked = true;
    return true;
  },
  release(): void {
    locked = false;
  },
};