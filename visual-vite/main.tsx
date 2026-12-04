/**
 * V1-10H-R3 — entrée Vite RN Web · composants prod + fixtures (sans SQLite).
 */
import { AppRegistry } from 'react-native';
import { VisualQaHarness } from '../src/qa/VisualQaHarness';
import type { VisualQaScreenId } from '../src/qa/visualFixtures';

function resolveScreen(): VisualQaScreenId {
  const params = new URLSearchParams(window.location.search);
  const raw = params.get('screen') ?? 'kingdom';
  const victory = params.get('victory') === '1' || params.get('victory') === 'true';
  if (raw === 'combat' && victory) return 'combat';
  return raw as VisualQaScreenId;
}

function RpgVitePreview() {
  const params = new URLSearchParams(window.location.search);
  const victory = params.get('victory') === '1' || params.get('victory') === 'true';
  const classId = (params.get('class') as 'rodeur' | 'gardien' | 'sage' | 'artisan' | null) ?? 'rodeur';
  return (
    <VisualQaHarness
      initialScreen={resolveScreen()}
      initialCombatVictory={victory}
      demoMode={false}
      showOverlay={false}
      classId={classId}
      dbReady={false}
      requireProdDb={false}
      dailyProdMode
    />
  );
}

const rootTag = document.getElementById('root');
if (!rootTag) {
  throw new Error('visual-vite: élément #root introuvable');
}

AppRegistry.registerComponent('RpgVitePreview', () => RpgVitePreview);
AppRegistry.runApplication('RpgVitePreview', {
  rootTag: rootTag as unknown as Parameters<typeof AppRegistry.runApplication>[1]['rootTag'],
});