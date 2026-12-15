import { ScrollView } from 'react-native';
import { BackupSettingsSection } from '@/src/design-system/BackupSettingsSection';
import { SettingsSubScreen } from '@/src/design-system/LifestyleSettingsHub';
import { MasterpieceCard } from '@/src/design-system/masterpiece/MasterpieceCard';
import { spacing } from '@/src/design-system/theme';

export const options = { title: 'Sauvegardes' };

export default function SettingsBackupScreen() {
  return (
    <ScrollView contentContainerStyle={{ padding: spacing.md }} testID="lifestyle-settings-scroll">
      <SettingsSubScreen testID="lifestyle-settings-backup-screen">
        <MasterpieceCard>
          <BackupSettingsSection embedded />
        </MasterpieceCard>
      </SettingsSubScreen>
    </ScrollView>
  );
}