import { Stack, useGlobalSearchParams, useRouter, useSegments } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { useAppStore } from '@/src/state/appStore';
import { useColors } from '@/src/design-system/theme';
import { ThemeProvider } from '@/src/design-system/ThemeProvider';
import { LIFESTYLE_PRODUCT } from '@/src/config/lifestyleProduct';
import { isOnboardingGateRestoreHold, isQaGateRestoreDeepLinkActive } from '@/src/config/lifestyleQaGate';

export { ErrorBoundary } from 'expo-router';

SplashScreen.preventAutoHideAsync();

function RootStack() {
  const colors = useColors();
  return (
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.bg } }}>
      <Stack.Screen name="onboarding/index" />
      <Stack.Screen name="qa-redemption-phase-e" options={{ headerShown: false }} />
      <Stack.Screen name="(tabs)" />
      <Stack.Screen name="points/history" options={{ headerShown: false }} />
      <Stack.Screen
        name="tools/breathing"
        options={{
          headerShown: true,
          title: 'Respiration',
          headerStyle: { backgroundColor: colors.bgElevated },
          headerTintColor: colors.ink,
        }}
      />
      <Stack.Screen
        name="tools/urge"
        options={{
          headerShown: true,
          title: 'Envie',
          headerStyle: { backgroundColor: colors.bgElevated },
          headerTintColor: colors.ink,
        }}
      />
      <Stack.Screen
        name="tools/challenges"
        options={{
          headerShown: true,
          title: 'Défis chronométrés',
          headerStyle: { backgroundColor: colors.bgElevated },
          headerTintColor: colors.ink,
        }}
      />
      <Stack.Screen
        name="tools/vape-adaptive"
        options={{
          headerShown: true,
          title: 'Vape — Mes défis',
          headerStyle: { backgroundColor: colors.bgElevated },
          headerTintColor: colors.ink,
        }}
      />
      <Stack.Screen
        name="tools/visual-preview"
        options={{
          headerShown: true,
          title: 'Aperçu visuel (dev)',
          headerStyle: { backgroundColor: colors.bgElevated },
          headerTintColor: colors.ink,
        }}
      />
      <Stack.Screen
        name="tools/hautes-terres-capture"
        options={{ headerShown: false }}
      />
      <Stack.Screen
        name="journal/index"
        options={{
          headerShown: true,
          title: 'Journal',
          headerStyle: { backgroundColor: colors.bgElevated },
          headerTintColor: colors.ink,
        }}
      />
      <Stack.Screen
        name="settings/index"
        options={{
          headerShown: true,
          title: 'Paramètres',
          headerStyle: { backgroundColor: colors.bgElevated },
          headerTintColor: colors.ink,
        }}
      />
      <Stack.Screen
        name="routines/index"
        options={{
          headerShown: true,
          title: 'Routines',
          headerStyle: { backgroundColor: colors.bgElevated },
          headerTintColor: colors.ink,
        }}
      />
      <Stack.Screen
        name="routines/[routineId]"
        options={{
          headerShown: true,
          title: 'Routine',
          headerStyle: { backgroundColor: colors.bgElevated },
          headerTintColor: colors.ink,
        }}
      />
      <Stack.Screen name="kingdom/combat" options={{ headerShown: false }} />
      <Stack.Screen name="kingdom/campaign" options={{ headerShown: false }} />
      <Stack.Screen name="kingdom/forge" options={{ headerShown: false }} />
      <Stack.Screen name="kingdom/bastion" options={{ headerShown: false }} />
      <Stack.Screen name="kingdom/remparts" options={{ headerShown: false }} />
      <Stack.Screen name="kingdom/training" options={{ headerShown: false }} />
      <Stack.Screen name="kingdom/arena" options={{ headerShown: false }} />
    </Stack>
  );
}

export default function RootLayout() {
  const ready = useAppStore((s) => s.ready);
  const profile = useAppStore((s) => s.profile);
  const bootstrap = useAppStore((s) => s.bootstrap);
  const router = useRouter();
  const segments = useSegments();
  const searchParams = useGlobalSearchParams<{ qaStep?: string | string[]; qaRestore?: string | string[] }>();
  const qaStepParam = Array.isArray(searchParams.qaStep) ? searchParams.qaStep[0] : searchParams.qaStep;
  const qaRestoreParam = Array.isArray(searchParams.qaRestore)
    ? searchParams.qaRestore[0]
    : searchParams.qaRestore;
  const qaOnboardingGateRestore =
    qaStepParam === 'restore' || qaRestoreParam === '1' || isQaGateRestoreDeepLinkActive();
  const colors = useColors();

  useEffect(() => {
    bootstrap().finally(() => {
      SplashScreen.hideAsync();
    });
  }, [bootstrap]);

  useEffect(() => {
    if (!ready) return;
    const qaHarness =
      segments[0] === 'tools' &&
      (segments.includes('visual-preview') || segments.includes('hautes-terres-capture'));
    if (qaHarness) return;
    const inOnboarding = segments[0] === 'onboarding';
    if (!profile?.onboardingDone && !inOnboarding) {
      router.replace(LIFESTYLE_PRODUCT ? '/onboarding/lifestyle' : '/onboarding');
    } else if (profile?.onboardingDone && inOnboarding) {
      // Laisse l’écran gate QA afficher conforme avant navigation (smoke + utilisateur).
      if (!qaOnboardingGateRestore && !isOnboardingGateRestoreHold()) {
        router.replace('/(tabs)/camp');
      }
    }
  }, [ready, profile, segments, router, qaOnboardingGateRestore]);

  const visualQaCaptureBuild =
    process.env.EXPO_PUBLIC_VISUAL_QA === '1' || process.env.EXPO_PUBLIC_HAUTES_TERRES_CAPTURE === '1';
  if (!ready && !visualQaCaptureBuild) {
    return (
      <SafeAreaProvider>
        <View style={{ flex: 1, backgroundColor: colors.bg, alignItems: 'center', justifyContent: 'center' }}>
          <ActivityIndicator color={colors.ember} />
        </View>
      </SafeAreaProvider>
    );
  }

  return (
    <SafeAreaProvider>
      <ThemeProvider>
        <StatusBar style="light" />
        <RootStack />
      </ThemeProvider>
    </SafeAreaProvider>
  );
}