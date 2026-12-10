/**
 * Normalise les deep links Android (ex. lifequest://settings → /settings).
 */
export function redirectSystemPath({ path }: { path: string; initial: boolean }): string {
  const raw = (path ?? '').trim();
  if (!raw) return path;

  const bare = raw.replace(/^[^:]+:\/\//, '').replace(/^\//, '').split('?')[0];
  if (bare === 'settings' || bare === 'settings/index') {
    return '/settings';
  }

  return path;
}