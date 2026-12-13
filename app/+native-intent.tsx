import { setQaGateRestoreDeepLinkActive } from '@/src/config/lifestyleQaGate';

/**
 * Normalise les deep links Android (ex. lifequest://settings → /settings).
 */
export function redirectSystemPath({ path }: { path: string; initial: boolean }): string {
  const raw = (path ?? '').trim();
  if (!raw) return path;

  const stripped = raw.replace(/^[^:]+:\/\//, '').replace(/^\//, '');
  const [bare, query] = stripped.split('?', 2);
  if (bare === 'settings' || bare === 'settings/index') {
    return query ? `/settings?${query}` : '/settings';
  }
  if (bare === 'onboarding/lifestyle/restore') {
    setQaGateRestoreDeepLinkActive(true);
    return '/onboarding/lifestyle?qaStep=restore&qaRestore=1';
  }
  if (bare === 'onboarding/lifestyle' || bare === 'onboarding/lifestyle/index') {
    return query ? `/onboarding/lifestyle?${query}` : '/onboarding/lifestyle';
  }
  if (bare === 'journal' || bare === 'journal/index') {
    return query ? `/(tabs)/journal?${query}` : '/(tabs)/journal';
  }

  return path;
}