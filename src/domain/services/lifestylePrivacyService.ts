import type { Db } from '../../data/db/client';
import * as settingsRepo from '../../data/db/repositories/settingsRepo';

const DISCREET_KEY = 'lifestyle_discreet_sensitive_v1';

export async function isDiscreetSensitiveEnabled(db: Db): Promise<boolean> {
  return (await settingsRepo.getSetting(db, DISCREET_KEY)) === '1';
}

export async function setDiscreetSensitive(db: Db, enabled: boolean): Promise<void> {
  await settingsRepo.setSetting(db, DISCREET_KEY, enabled ? '1' : '0');
}