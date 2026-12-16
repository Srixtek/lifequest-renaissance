import { ScrollView } from 'react-native';
import { LifestyleHomeLayoutSettings } from '@/src/design-system/LifestyleHomeLayoutSettings';
import { SettingsSubScreen } from '@/src/design-system/LifestyleSettingsHub';
import { spacing } from '@/src/design-system/theme';

export default function SettingsHomeScreen() {
  return (
    <ScrollView contentContainerStyle={{ padding: spacing.md }}>
      <SettingsSubScreen testID="lifestyle-settings-home-screen">
        <LifestyleHomeLayoutSettings />
      </SettingsSubScreen>
    </ScrollView>
  );
}