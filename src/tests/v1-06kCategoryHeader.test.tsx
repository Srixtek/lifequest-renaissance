import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { ThemeProvider } from '../design-system/ThemeProvider';
import { CategoryHeader } from '../design-system/CategoryHeader';

const wrap = (node: React.ReactElement) => (
  <SafeAreaProvider
    initialMetrics={{
      frame: { x: 0, y: 0, width: 360, height: 640 },
      insets: { top: 0, left: 0, right: 0, bottom: 0 },
    }}
  >
    <ThemeProvider>{node}</ThemeProvider>
  </SafeAreaProvider>
);

describe('CategoryHeader', () => {
  test('retour, titre et paramètres', async () => {
    const onBack = jest.fn();
    const onSettings = jest.fn();
    await render(wrap(<CategoryHeader title="Vape" categoryId="vape" onBack={onBack} onSettings={onSettings} />));
    expect(screen.getByText('Vape')).toBeTruthy();
    fireEvent.press(screen.getByLabelText('Retour aux habitudes'));
    fireEvent.press(screen.getByLabelText('Paramètres de la catégorie'));
    expect(onBack).toHaveBeenCalled();
    expect(onSettings).toHaveBeenCalled();
  });
});