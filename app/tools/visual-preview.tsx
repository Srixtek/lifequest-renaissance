import { useLocalSearchParams } from 'expo-router';
import { Text, View } from 'react-native';
import { Screen } from '@/src/design-system/ui';
import { VisualQaHarness } from '@/src/qa/VisualQaHarness';
import { spacing, typography } from '@/src/design-system/theme';
import type { VisualQaScreenId } from '@/src/qa/visualFixtures';

const HARNESS_ENABLED = __DEV__ || process.env.EXPO_PUBLIC_VISUAL_QA === '1';

/**
 * Harness isolé — composants de présentation réels, fixtures QA.
 * Activé en __DEV__ ou export `EXPO_PUBLIC_VISUAL_QA=1` (pipeline V1-10E).
 */
export default function VisualPreviewScreen() {
  const params = useLocalSearchParams<{
    screen?: string;
    victory?: string;
    overlay?: string;
    demo?: string;
  }>();

  if (!HARNESS_ENABLED) {
    return (
      <Screen>
        <Text style={{ ...typography.body, color: '#999' }}>Aperçu visuel réservé au mode développement.</Text>
      </Screen>
    );
  }

  const screen = (params.screen as VisualQaScreenId | undefined) ?? 'combat';
  const combatVictory = params.victory === '1' || params.victory === 'true';
  const showOverlay = params.overlay === '1' || params.overlay === 'true';
  const demoMode = params.demo !== '0' && params.demo !== 'false';

  return (
    <Screen style={{ paddingTop: spacing.sm }}>
      <View testID="visual-qa-harness-root">
      <Text style={{ ...typography.title, textAlign: 'center', marginBottom: spacing.xs }}>QA visuelle V1-10E</Text>
      <Text style={{ ...typography.caption, color: '#8a9a94', textAlign: 'center', marginBottom: spacing.sm }}>
        Fixtures A–J · capture Playwright sur export web
      </Text>
      <VisualQaHarness
        initialScreen={screen}
        initialCombatVictory={combatVictory}
        demoMode={demoMode}
        showOverlay={showOverlay}
      />
      </View>
    </Screen>
  );
}