import React from 'react';
import { render } from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { ThemeProvider } from '../design-system/ThemeProvider';
import { TabWalletTitleBar } from '../design-system/ux/TabWalletTitleBar';
import { TabScrollView } from '../design-system/ui';
import { Text } from 'react-native';

const metrics = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 44, bottom: 34, left: 0, right: 0 },
};

function wrap(child: React.ReactElement) {
  return (
    <SafeAreaProvider initialMetrics={metrics}>
      <ThemeProvider>{child}</ThemeProvider>
    </SafeAreaProvider>
  );
}

describe('V1-11C-R — safe area rendu', () => {
  test('TabWalletTitleBar — paddingTop ≥ inset status bar', async () => {
    const { getByTestId } = await render(wrap(<TabWalletTitleBar title="Quêtes" />));
    const bar = getByTestId('tab-wallet-title-bar');
    const flat = Array.isArray(bar.props.style) ? Object.assign({}, ...bar.props.style) : bar.props.style;
    expect(flat.paddingTop).toBeGreaterThanOrEqual(44);
  });

  test('TabScrollView safeTop — paddingTop écran ≥ inset', async () => {
    const { getByTestId } = await render(
      wrap(
        <TabScrollView safeTop>
          <Text>contenu</Text>
        </TabScrollView>,
      ),
    );
    const screen = getByTestId('lq-screen');
    const flat = Array.isArray(screen.props.style)
      ? Object.assign({}, ...screen.props.style.filter(Boolean))
      : screen.props.style;
    expect(flat.paddingTop).toBeGreaterThanOrEqual(44);
  });
});