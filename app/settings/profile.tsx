import { ScrollView } from 'react-native';
import { LifestyleProfileSettings } from '@/src/design-system/LifestyleProfileSettings';
import { SettingsSubScreen } from '@/src/design-system/LifestyleSettingsHub';
import { spacing } from '@/src/design-system/theme';

export const options = { title: 'Profil' };

export default function SettingsProfileScreen() {
  return (
    <ScrollView contentContainerStyle={{ padding: spacing.md }}>
      <SettingsSubScreen testID="lifestyle-settings-profile-screen">
        <LifestyleProfileSettings />
      </SettingsSubScreen>
    </ScrollView>
  );
}