import { Stack } from 'expo-router';
import { useColors } from '@/src/design-system/theme';

export default function SettingsLayout() {
  const colors = useColors();
  return (
    <Stack
      screenOptions={{
        headerShown: true,
        headerStyle: { backgroundColor: colors.bgElevated },
        headerTintColor: colors.ink,
      }}
    />
  );
}