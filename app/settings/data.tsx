import { ScrollView } from 'react-native';
import { DataManagementSettingsSection } from '@/src/design-system/DataManagementSettingsSection';
import { SettingsSubScreen } from '@/src/design-system/LifestyleSettingsHub';
import { spacing } from '@/src/design-system/theme';

export const options = { title: 'Gestion des données' };

export default function SettingsDataScreen() {
  return (
    <ScrollView contentContainerStyle={{ padding: spacing.md }} testID="lifestyle-settings-scroll">
      <SettingsSubScreen testID="lifestyle-settings-data-screen">
        <DataManagementSettingsSection embedded />
      </SettingsSubScreen>
    </ScrollView>
  );
}