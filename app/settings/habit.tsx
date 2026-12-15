import { ScrollView } from 'react-native';
import { Body } from '@/src/design-system/ui';
import { CustomHabitForm } from '@/src/design-system/CustomHabitForm';
import { SettingsSubScreen } from '@/src/design-system/LifestyleSettingsHub';
import { spacing } from '@/src/design-system/theme';
import { useAppStore } from '@/src/state/appStore';

export default function SettingsHabitScreen() {
  const refresh = useAppStore((s) => s.refresh);
  return (
    <ScrollView contentContainerStyle={{ padding: spacing.md }}>
      <SettingsSubScreen>
        <Body muted>Habitude personnalisée — rangée dans une catégorie existante.</Body>
        <CustomHabitForm onCreated={refresh} />
      </SettingsSubScreen>
    </ScrollView>
  );
}