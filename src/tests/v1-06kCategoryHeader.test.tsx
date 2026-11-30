import { render, screen, fireEvent } from '@testing-library/react-native';
import { CategoryHeader } from '../design-system/CategoryHeader';

jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 12, bottom: 0, left: 0, right: 0 }),
}));

describe('CategoryHeader', () => {
  test('retour, titre et paramètres', async () => {
    const onBack = jest.fn();
    const onSettings = jest.fn();
    await render(
      <CategoryHeader title="Vape" symbol="💨" onBack={onBack} onSettings={onSettings} />,
    );
    expect(screen.getByText(/💨 Vape/)).toBeTruthy();
    fireEvent.press(screen.getByText('← Habitudes'));
    fireEvent.press(screen.getByText('Paramètres'));
    expect(onBack).toHaveBeenCalled();
    expect(onSettings).toHaveBeenCalled();
  });
});