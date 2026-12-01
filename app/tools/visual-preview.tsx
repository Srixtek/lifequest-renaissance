import { Text } from 'react-native';
import { Screen } from '@/src/design-system/ui';
import { VisualQaHarness } from '@/src/qa/VisualQaHarness';
import { spacing, typography } from '@/src/design-system/theme';

/**
 * Harness isolé (__DEV__) — composants de présentation réels, fixtures QA, sans SQLite.
 * Expo web échoue si le bundle tire `expo-sqlite` (wa-sqlite.wasm) ; ce fichier n’importe pas la DB.
 */
export default function VisualPreviewScreen() {
  if (!__DEV__) {
    return (
      <Screen>
        <Text style={{ ...typography.body, color: '#999' }}>Aperçu visuel réservé au mode développement.</Text>
      </Screen>
    );
  }

  return (
    <Screen style={{ paddingTop: spacing.sm }}>
      <Text style={{ ...typography.title, textAlign: 'center', marginBottom: spacing.xs }}>QA visuelle V1-09G</Text>
      <Text style={{ ...typography.caption, color: '#8a9a94', textAlign: 'center', marginBottom: spacing.sm }}>
        Fixtures A–J · captures via scripts/visual-qa-capture.mjs (Playwright + Jest mount) · export web bloqué par wasm
      </Text>
      <VisualQaHarness />
    </Screen>
  );
}