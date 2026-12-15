import { ScrollView } from 'react-native';
import { LifestylePrivacySettings } from '@/src/design-system/LifestylePrivacySettings';
import { SettingsSubScreen } from '@/src/design-system/LifestyleSettingsHub';
import { spacing } from '@/src/design-system/theme';

export default function SettingsPrivacyScreen() {
  return (
    <ScrollView contentContainerStyle={{ padding: spacing.md }}>
      <SettingsSubScreen>
        <LifestylePrivacySettings />
      </SettingsSubScreen>
    </ScrollView>
  );
}