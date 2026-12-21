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
        headerTitleStyle: { color: colors.ink, fontWeight: '700' },
        headerShadowVisible: false,
        contentStyle: { backgroundColor: colors.bg },
      }}
    >
      <Stack.Screen name="index" options={{ title: 'Paramètres' }} />
      <Stack.Screen name="appearance" options={{ title: 'Apparence' }} />
      <Stack.Screen name="profile" options={{ title: 'Profil' }} />
      <Stack.Screen name="home" options={{ title: "Personnalisation de l'Accueil" }} />
      <Stack.Screen name="privacy" options={{ title: 'Confidentialité' }} />
      <Stack.Screen name="feedback" options={{ title: 'Sons & vibrations' }} />
      <Stack.Screen name="backup" options={{ title: 'Sauvegardes & intégrité' }} />
      <Stack.Screen name="data" options={{ title: 'Gestion des données' }} />
      <Stack.Screen name="habit" options={{ title: 'Créer une habitude' }} />
      <Stack.Screen name="help" options={{ title: 'Aide' }} />
      <Stack.Screen name="legacy-rpg" options={{ title: 'Paramètres (RPG)' }} />
    </Stack>
  );
}