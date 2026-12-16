import type { Db } from '../../data/db/client';
import * as settingsRepo from '../../data/db/repositories/settingsRepo';

const AVATAR_KEY = 'lifestyle_profile_avatar_v1';

export const PROFILE_AVATAR_OPTIONS = [
  { id: 'spark', label: '✦' },
  { id: 'leaf', label: '🌿' },
  { id: 'flame', label: '🔥' },
  { id: 'moon', label: '🌙' },
  { id: 'wave', label: '〰' },
  { id: 'star', label: '★' },
] as const;

export async function loadProfileAvatarId(db: Db): Promise<string> {
  const raw = await settingsRepo.getSetting(db, AVATAR_KEY);
  if (raw && PROFILE_AVATAR_OPTIONS.some((o) => o.id === raw)) return raw;
  return 'spark';
}

export async function saveProfileAvatarId(db: Db, id: string): Promise<void> {
  const safe = PROFILE_AVATAR_OPTIONS.some((o) => o.id === id) ? id : 'spark';
  await settingsRepo.setSetting(db, AVATAR_KEY, safe);
}

export function avatarGlyph(id: string): string {
  return PROFILE_AVATAR_OPTIONS.find((o) => o.id === id)?.label ?? '✦';
}