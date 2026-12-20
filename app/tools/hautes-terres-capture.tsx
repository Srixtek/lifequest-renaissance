import { useLocalSearchParams } from 'expo-router';
import { View, Text } from 'react-native';
import { Screen } from '@/src/design-system/ui';
import {
  HautesTerresCapturePanel,
  type HautesTerresCapturePanelId,
} from '@/src/qa/HautesTerresCapturePanel';

const ENABLED = __DEV__ || process.env.EXPO_PUBLIC_HAUTES_TERRES_CAPTURE === '1';

function parsePanel(raw: string | string[] | undefined): HautesTerresCapturePanelId {
  const v = Array.isArray(raw) ? raw[0] : raw;
  if (
    v === 'habitudes' ||
    v === 'bilan' ||
    v === 'bilan-scroll' ||
    v === 'journal' ||
    v === 'parametres'
  ) {
    return v;
  }
  return 'accueil';
}

/** Harness capture Les Hautes Terres (web export + Playwright). */
export default function HautesTerresCaptureScreen() {
  const { panel: panelParam } = useLocalSearchParams<{ panel?: string }>();
  const panel = parsePanel(panelParam);

  if (!ENABLED) {
    return (
      <Screen>
        <Text>Capture Hautes Terres désactivée.</Text>
      </Screen>
    );
  }

  return (
    <Screen style={{ paddingHorizontal: 0, paddingTop: 0 }}>
      <View style={{ flex: 1 }} testID="hautes-terres-capture-ready">
        <HautesTerresCapturePanel panel={panel} />
      </View>
    </Screen>
  );
}