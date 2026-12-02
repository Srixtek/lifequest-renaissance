import { useState } from 'react';
import { ScrollView } from 'react-native';
import { useRouter } from 'expo-router';
import { Body, Screen } from '@/src/design-system/ui';
import { RpgScreenHeader } from '@/src/design-system/ux/RpgScreenHeader';
import { ForgeEquipmentPanel } from '@/src/design-system/ForgeEquipmentPanel';
import { spacing } from '@/src/design-system/theme';
import { FORGE_LEVEL_LABELS, FORGE_MAX_LEVEL } from '@/src/data/content/kingdom';
import { previewForgeDamageBonus } from '@/src/domain/combat/combatEngine';
import { confirmForgeUpgrade } from '@/src/domain/services/kingdomService';
import { useKingdomScreen } from '@/src/design-system/kingdom/useKingdomScreen';
import { BuildingUpgradeCard } from '@/src/design-system/kingdom/BuildingUpgradeCard';

export default function KingdomForgeScreen() {
  const router = useRouter();
  const { kingdom, msg, setMsg, busy, runKingdom, load } = useKingdomScreen();
  const [forgeConfirm, setForgeConfirm] = useState(false);

  if (!kingdom) {
    return (
      <Screen>
        <Body muted>Chargement forge…</Body>
      </Screen>
    );
  }

  const nextLabel = kingdom.forge.nextLevel ? FORGE_LEVEL_LABELS[kingdom.forge.nextLevel] : null;

  return (
    <Screen style={{ flex: 1, paddingTop: spacing.md }}>
      <RpgScreenHeader
        title="Forge"
        subtitle="Équipements et potions — grille défilante."
        onBack={() => router.back()}
      />
      {msg ? <Body muted>{msg}</Body> : null}
      <ScrollView
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: spacing.xxl }}
        accessibilityLabel="forge-scroll"
      >
        <BuildingUpgradeCard
          buildingId="forge"
          label="Forge"
          levelLabel={FORGE_LEVEL_LABELS[kingdom.forge.level]}
          level={kingdom.forge.level}
          maxLevel={FORGE_MAX_LEVEL}
          effectSummary={`Dégâts ${kingdom.forge.baseDamagePreview}`}
          nextEffectSummary={
            kingdom.forge.nextLevel != null
              ? `Dégâts ${previewForgeDamageBonus(kingdom.forge.nextLevel)}`
              : null
          }
          nextLevel={kingdom.forge.nextLevel}
          upgradeCost={kingdom.forge.upgradeCost}
          canUpgrade={kingdom.canUpgrade}
          busy={busy}
          confirmOpen={forgeConfirm}
          onRequestUpgrade={() => setForgeConfirm(true)}
          onCancelConfirm={() => setForgeConfirm(false)}
          onConfirm={() =>
            runKingdom(async (db) => {
              const r = await confirmForgeUpgrade(db, kingdom.forge.level);
              setForgeConfirm(false);
              return { message: r.message };
            })
          }
        />
        <ForgeEquipmentPanel busy={busy} onMessage={setMsg} onRefresh={load} />
      </ScrollView>
    </Screen>
  );
}