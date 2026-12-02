import { useEffect, useState } from 'react';
import { useLocalSearchParams, useNavigation } from 'expo-router';
import { View } from 'react-native';
import { Screen } from '@/src/design-system/ui';
import { VisualQaHarness } from '@/src/qa/VisualQaHarness';
import { spacing } from '@/src/design-system/theme';
import type { VisualQaScreenId } from '@/src/qa/visualFixtures';
import type { ClassId } from '@/src/domain/models/types';
import { ensureVisualQaSeed } from '@/src/qa/visualQaSeed';
import { useAppStore } from '@/src/state/appStore';

const HARNESS_ENABLED = __DEV__ || process.env.EXPO_PUBLIC_VISUAL_QA === '1';

/**
 * Harness isolé — composants prod + fixtures QA.
 * Activé en __DEV__ ou export `EXPO_PUBLIC_VISUAL_QA=1` (pipeline V1-10E-R).
 */
export default function VisualPreviewScreen() {
  const params = useLocalSearchParams<{
    screen?: string;
    victory?: string;
    overlay?: string;
    demo?: string;
    class?: string;
  }>();
  const navigation = useNavigation();
  const bootstrap = useAppStore((s) => s.bootstrap);
  const refresh = useAppStore((s) => s.refresh);
  const [dbReady, setDbReady] = useState(false);

  const screen = (params.screen as VisualQaScreenId | undefined) ?? 'combat';
  const combatVictory = params.victory === '1' || params.victory === 'true';
  const showOverlay = params.overlay === '1' || params.overlay === 'true';
  const demoMode = params.demo !== '0' && params.demo !== 'false';
  const classId = (params.class as ClassId | undefined) ?? 'rodeur';

  useEffect(() => {
    navigation.setOptions({ headerShown: demoMode });
  }, [demoMode, navigation]);

  useEffect(() => {
    if (!HARNESS_ENABLED) return;
    let cancelled = false;
    (async () => {
      await bootstrap();
      await ensureVisualQaSeed(classId);
      await refresh();
      if (!cancelled) setDbReady(true);
    })();
    return () => {
      cancelled = true;
    };
  }, [bootstrap, refresh, classId]);

  if (!HARNESS_ENABLED) {
    return (
      <Screen>
        <View />
      </Screen>
    );
  }

  return (
    <Screen style={{ paddingTop: demoMode ? spacing.sm : 0, paddingHorizontal: demoMode ? undefined : 0 }}>
      <View testID="visual-qa-harness-root" style={{ flex: 1 }}>
        <VisualQaHarness
          initialScreen={screen}
          initialCombatVictory={combatVictory}
          demoMode={demoMode}
          showOverlay={showOverlay}
          classId={classId}
          dbReady={dbReady}
        />
      </View>
    </Screen>
  );
}