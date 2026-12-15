import { useCallback, useEffect, useState } from 'react';
import { Switch, View } from 'react-native';
import { Body } from './ui';
import { spacing, useThemedStyles } from './theme';
import { getDb } from '../data/db/client';
import { isDiscreetSensitiveEnabled, setDiscreetSensitive } from '../domain/services/lifestylePrivacyService';

export function LifestylePrivacySettings() {
  const [on, setOn] = useState(false);
  const styles = useThemedStyles((c) => ({
    row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: spacing.md },
  }));

  const load = useCallback(async () => {
    const db = await getDb();
    setOn(await isDiscreetSensitiveEnabled(db));
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const toggle = async (next: boolean) => {
    const db = await getDb();
    await setDiscreetSensitive(db, next);
    setOn(next);
  };

  return (
    <View testID="lifestyle-settings-privacy">
      <Body muted>
        Toutes les données restent sur l&apos;appareil. Le mode discret remplace certains libellés sensibles par des
        intitulés neutres à l&apos;affichage (aucune suppression en base).
      </Body>
      <View style={styles.row}>
        <Body>Libellés discrets (vape, pornographie…)</Body>
        <Switch
          accessibilityRole="switch"
          value={on}
          onValueChange={(v) => void toggle(v)}
          testID="lifestyle-privacy-discreet"
        />
      </View>
    </View>
  );
}