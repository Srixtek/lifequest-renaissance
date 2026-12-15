import { ScrollView } from 'react-native';
import { ThemeAppearanceSection } from '@/src/design-system/ThemeAppearanceSection';
import { SettingsSubScreen } from '@/src/design-system/LifestyleSettingsHub';
import { spacing } from '@/src/design-system/theme';

export default function SettingsAppearanceScreen() {
  return (
    <ScrollView contentContainerStyle={{ padding: spacing.md }}>
      <SettingsSubScreen>
        <ThemeAppearanceSection embedded />
      </SettingsSubScreen>
    </ScrollView>
  );
}