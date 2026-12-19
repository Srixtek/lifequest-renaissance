import { setQaGateRestoreDeepLinkActive, stashQaJournalCommitBody } from '@/src/config/lifestyleQaGate';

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
  if (bare === 'camp' || bare === 'camp/index' || bare === '(tabs)/camp') {
    return query ? `/(tabs)/camp?${query}` : '/(tabs)/camp';
  }
  if (bare === 'qa-redemption-phase-e' || bare === 'qa/redemption-phase-e') {
    return '/qa-redemption-phase-e';
  }
  if (bare === 'journal' || bare === 'journal/index') {
    if (query) {
      const qs = new URLSearchParams(query);
      if (qs.get('qaJournalCommit') === '1') {
        const body = qs.get('qaBody');
        if (body) stashQaJournalCommitBody(decodeURIComponent(body.replace(/\+/g, ' ')));
      }
    }
    return query ? `/(tabs)/journal?${query}` : '/(tabs)/journal';
  }

  return path;
}