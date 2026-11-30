import { useState } from 'react';
import { Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Body, Button, Screen, SecondaryLink } from '@/src/design-system/ui';
import { CompactScreenHeader } from '@/src/design-system/ux/CompactScreenHeader';
import { spacing, typography, useThemedStyles } from '@/src/design-system/theme';
import type { KingdomBuildingId } from '@/src/data/content/kingdomBuildings';
import { confirmBuildingUpgrade } from '@/src/domain/services/kingdomService';
import { useKingdomScreen } from '@/src/design-system/kingdom/useKingdomScreen';

export default function KingdomBastionScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ focus?: string }>();
  const { kingdom, msg, busy, runKingdom } = useKingdomScreen();
  const [buildingConfirm, setBuildingConfirm] = useState<KingdomBuildingId | null>(
    params.focus === 'remparts' ? 'remparts' : null,
  );
  const styles = useThemedStyles((colors) => ({
    title: { ...typography.subtitle, color: colors.gold, marginBottom: spacing.xs },
    meta: { ...typography.caption, color: colors.muted, marginBottom: spacing.sm, lineHeight: 18 },
    actions: { gap: spacing.xs, marginTop: spacing.xs },
  }));

  if (!kingdom) {
    return (
      <Screen>
        <Body muted>Chargement bastion…</Body>
      </Screen>
    );
  }

  return (
    <Screen style={{ paddingTop: spacing.md }}>
      <CompactScreenHeader
        title="Bastion"
        subtitle="Améliorations permanentes — or uniquement."
        trailing={<SecondaryLink label="Retour" onPress={() => router.back()} />}
      />
      {msg ? <Body muted>{msg}</Body> : null}
      {kingdom.buildings.map((b) => (
        <View key={b.id} style={{ marginBottom: spacing.md }}>
          <Text style={styles.title}>
            {b.label} · {b.levelLabel} (niv. {b.level})
          </Text>
          <Text style={styles.meta}>{b.effectSummary}</Text>
          {b.nextLevel && b.upgradeCost ? (
            buildingConfirm === b.id ? (
              <View style={styles.actions}>
                <Body>Dépenser {b.upgradeCost} or ?</Body>
                <Button
                  label="Confirmer"
                  disabled={busy || !b.canUpgrade}
                  onPress={() =>
                    runKingdom(async (db) => {
                      const r = await confirmBuildingUpgrade(db, b.id, b.level);
                      setBuildingConfirm(null);
                      return { message: r.message };
                    })
                  }
                />
                <Button label="Annuler" variant="ghost" onPress={() => setBuildingConfirm(null)} />
              </View>
            ) : (
              <Button
                label={
                  b.canUpgrade
                    ? `Améliorer · ${b.upgradeCost} or`
                    : `Améliorer · ${b.upgradeCost} or (insuffisant)`
                }
                variant={b.canUpgrade ? 'primary' : 'secondary'}
                disabled={busy || !b.canUpgrade}
                onPress={() => setBuildingConfirm(b.id)}
              />
            )
          ) : (
            <Body muted>Niveau maximum.</Body>
          )}
        </View>
      ))}
    </Screen>
  );
}