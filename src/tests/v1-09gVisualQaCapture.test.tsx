jest.mock('react-native-safe-area-context', () => {
  const React = require('react');
  const { View } = require('react-native');
  return {
    SafeAreaProvider: ({ children }: { children: React.ReactNode }) => <View>{children}</View>,
    useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
  };
});

jest.mock('expo-router', () => {
  const React = require('react');
  return {
    useRouter: () => ({ push: jest.fn(), back: jest.fn() }),
    useFocusEffect: (cb: () => void | (() => void)) => {
      React.useEffect(() => cb(), []);
    },
    useLocalSearchParams: () => ({}),
    useNavigation: () => ({ setOptions: jest.fn() }),
  };
});

jest.mock('../qa/VisualQaProdPanels', () => ({
  VisualQaProdPanels: () => null,
}));

jest.mock('react-native-reanimated', () => {
  const RN = require('react-native');
  return {
    __esModule: true,
    default: {
      View: RN.View,
      createAnimatedComponent: (Comp: unknown) => Comp,
    },
    FadeIn: { duration: () => ({}) },
    FadeOut: { duration: () => ({}) },
  };
});

import React from 'react';
import * as fs from 'fs';
import * as path from 'path';
import { render } from '@testing-library/react-native';
import { ThemeProvider } from '../design-system/ThemeProvider';
import { VisualQaHarness } from '../qa/VisualQaHarness';
import { VISUAL_QA_SCREEN_ORDER, type VisualQaScreenId } from '../qa/visualFixtures';

const OUT = process.env.VISUAL_QA_OUT ?? path.join(__dirname, '../../qa/visual');

describe('V1-09G — captures harness (montage Jest)', () => {
  const mounts: { screen: VisualQaScreenId; fixture: string; ok: boolean }[] = [];

  for (const entry of VISUAL_QA_SCREEN_ORDER) {
    test(`monte ${entry.label} (${entry.fixture})`, async () => {
      const { findByTestId, unmount } = await render(
        <VisualQaHarness initialScreen={entry.id} demoMode={false} showOverlay={false} />,
      );
      let ok = false;
      try {
        await findByTestId(`visual-qa-fixture-${entry.fixture}`, {}, { timeout: 4000 });
        ok = true;
      } catch {
        ok = false;
      }
      mounts.push({ screen: entry.id, fixture: entry.fixture, ok });
      expect(ok).toBe(true);
      unmount();
    });
  }

  afterAll(() => {
    fs.mkdirSync(OUT, { recursive: true });
    const html = `<!DOCTYPE html><html><head><meta charset="utf-8"/><title>V1-09G mount matrix</title>
<style>body{font-family:system-ui;background:#1a201c;color:#e8f0ec;padding:16px}
.card{border:1px solid #3a5048;border-radius:8px;padding:12px;margin:8px 0;background:#243028}</style></head><body>
<h1>V1-09G — montages Jest (preuve structurelle)</h1>
<p>Composants RN réels rendus par Jest — pas un doublon HTML. PNG via Playwright sur cette page + captures natives recommandées.</p>
${mounts
  .map(
    (m) =>
      `<motion.div class="card"><strong>${m.fixture}</strong> ${m.screen} — ${m.ok ? 'OK' : 'FAIL'}</motion.div>`,
  )
  .join('\n')}
</body></html>`;
    fs.writeFileSync(path.join(OUT, 'mount-matrix.html'), html.replace(/motion\./g, ''));
    fs.writeFileSync(path.join(OUT, 'mount-matrix.json'), JSON.stringify(mounts, null, 2));
  });
});