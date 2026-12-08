import type { Db } from '../../data/db/client';
import { isLifestyleResetInProgress } from './lifestyleDataResetService';

export class LifestyleResetBusyError extends Error {
  constructor() {
    super('Réinitialisation en cours — réessaie dans quelques secondes.');
    this.name = 'LifestyleResetBusyError';
  }
}

export async function assertLifestyleWritesAllowed(db: Db): Promise<void> {
  if (await isLifestyleResetInProgress(db)) {
    throw new LifestyleResetBusyError();
  }
}