import { ThemeAppearanceSection } from '@/src/design-system/ThemeAppearanceSection';
import { SettingsSubScreen } from '@/src/design-system/LifestyleSettingsHub';
import { spacing } from '@/src/design-system/theme';
import { Screen } from '@/src/design-system/ui';

export default function SettingsAppearanceScreen() {
  return (
    <Screen style={{ padding: spacing.md }}>
      <SettingsSubScreen testID="lifestyle-settings-appearance">
        <ThemeAppearanceSection embedded />
      </SettingsSubScreen>
    </Screen>
  );
}