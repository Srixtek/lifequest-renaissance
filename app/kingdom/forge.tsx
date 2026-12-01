import { useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Body, Button, Screen, SecondaryLink } from '@/src/design-system/ui';
import { CompactScreenHeader } from '@/src/design-system/ux/CompactScreenHeader';
import { ForgeEquipmentPanel } from '@/src/design-system/ForgeEquipmentPanel';
import { spacing, typography, useThemedStyles } from '@/src/design-system/theme';
import { FORGE_LEVEL_LABELS } from '@/src/data/content/kingdom';
import { confirmForgeUpgrade } from '@/src/domain/services/kingdomService';
import { useKingdomScreen } from '@/src/design-system/kingdom/useKingdomScreen';

export default function KingdomForgeScreen() {
  const router = useRouter();
  const { kingdom, msg, setMsg, busy, runKingdom, load } = useKingdomScreen();
  const [forgeConfirm, setForgeConfirm] = useState(false);
  const styles = useThemedStyles((colors) => ({
    meta: { ...typography.caption, color: colors.muted, marginBottom: spacing.sm, lineHeight: 18 },
    actions: { gap: spacing.xs },
  }));

  if (!kingdom) {
    return (
      <Screen>
        <Body muted>Chargement forge…</Body>
      </Screen>
    );
  }

  return (
    <Screen style={{ flex: 1, paddingTop: spacing.md }}>
      <ScrollView
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: spacing.xxl }}
      >
        <CompactScreenHeader
          title="Forge"
          subtitle="Équipements et potions — grille et fiches."
          trailing={<SecondaryLink label="Retour" onPress={() => router.back()} />}
        />
        <Text style={{ ...typography.subtitle, color: '#d4a843' }}>
          Forge · {FORGE_LEVEL_LABELS[kingdom.forge.level]} (niv. {kingdom.forge.level})
        </Text>
        <Text style={styles.meta}>
          Dégâts {kingdom.forge.baseDamagePreview}
          {kingdom.forge.nextLevel && kingdom.forge.upgradeCost
            ? ` · prochain : ${FORGE_LEVEL_LABELS[kingdom.forge.nextLevel]} — ${kingdom.forge.upgradeCost} or`
            : ' · niveau max'}
        </Text>
        {kingdom.forge.nextLevel && kingdom.forge.upgradeCost ? (
          forgeConfirm ? (
            <View style={styles.actions}>
              <Body>Dépenser {kingdom.forge.upgradeCost} or ?</Body>
              <Button
                label="Confirmer"
                disabled={busy || !kingdom.canUpgrade}
                onPress={() =>
                  runKingdom(async (db) => {
                    const r = await confirmForgeUpgrade(db, kingdom.forge.level);
                    setForgeConfirm(false);
                    return { message: r.message };
                  })
                }
                compact
              />
              <Button label="Annuler" variant="ghost" onPress={() => setForgeConfirm(false)} compact />
            </View>
          ) : (
            <Button
              label={
                kingdom.canUpgrade
                  ? `Améliorer la forge · ${kingdom.forge.upgradeCost} or`
                  : `Améliorer · ${kingdom.forge.upgradeCost} or (insuffisant)`
              }
              disabled={!kingdom.canUpgrade || busy}
              onPress={() => setForgeConfirm(true)}
              compact
            />
          )
        ) : null}
        {msg ? <Body muted>{msg}</Body> : null}
        <ForgeEquipmentPanel busy={busy} onMessage={setMsg} onRefresh={load} />
      </ScrollView>
    </Screen>
  );
}