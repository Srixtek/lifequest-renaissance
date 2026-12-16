import { ScrollView } from 'react-native';
import { FeedbackPrefsSection } from '@/src/design-system/FeedbackPrefsSection';
import { SettingsSubScreen } from '@/src/design-system/LifestyleSettingsHub';
import { spacing } from '@/src/design-system/theme';

export default function SettingsFeedbackScreen() {
  return (
    <ScrollView contentContainerStyle={{ padding: spacing.md }}>
      <SettingsSubScreen>
        <FeedbackPrefsSection embedded />
      </SettingsSubScreen>
    </ScrollView>
  );
}