import { ThemeAppearanceSection } from '@/src/design-system/ThemeAppearanceSection';
import { SettingsSubScreen } from '@/src/design-system/LifestyleSettingsHub';
import { TabScrollView } from '@/src/design-system/ui';

export default function SettingsAppearanceScreen() {
  return (
    <TabScrollView scrollTestID="lifestyle-settings-appearance-scroll" safeTop>
      <SettingsSubScreen testID="lifestyle-settings-appearance">
        <ThemeAppearanceSection embedded />
      </SettingsSubScreen>
    </TabScrollView>
  );
}