import { View } from 'react-native';
import { BackupSettingsSection } from '@/src/design-system/BackupSettingsSection';
import { SettingsSubScreen } from '@/src/design-system/LifestyleSettingsHub';
import { MasterpieceCard } from '@/src/design-system/masterpiece/MasterpieceCard';
import { useMasterpieceSemanticTokens } from '@/src/design-system/masterpiece/semanticTokens';
import { spacing } from '@/src/design-system/theme';
import { Screen } from '@/src/design-system/ui';

export const options = { title: 'Sauvegardes' };

export default function SettingsBackupScreen() {
  const semantic = useMasterpieceSemanticTokens();
  return (
    <Screen style={{ padding: spacing.md }}>
      <View testID="lifestyle-settings-scroll">
      <SettingsSubScreen testID="lifestyle-settings-backup-screen">
        <MasterpieceCard accentBorderColor={semantic.feedback.warning}>
          <BackupSettingsSection embedded />
        </MasterpieceCard>
      </SettingsSubScreen>
      </View>
    </Screen>
  );
}