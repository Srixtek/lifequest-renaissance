import { useState } from 'react';
import { ScrollView } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Body, Screen } from '@/src/design-system/ui';
import { RpgScreenHeader } from '@/src/design-system/ux/RpgScreenHeader';
import type { KingdomBuildingId } from '@/src/data/content/kingdomBuildings';
import { KINGDOM_BUILDING_IDS } from '@/src/data/content/kingdomBuildings';
import { spacing } from '@/src/design-system/theme';
import { confirmBuildingUpgrade } from '@/src/domain/services/kingdomService';
import { useKingdomScreen } from '@/src/design-system/kingdom/useKingdomScreen';
import { BuildingUpgradeCard } from '@/src/design-system/kingdom/BuildingUpgradeCard';

export default function KingdomBastionScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ focus?: string }>();
  const { kingdom, msg, busy, runKingdom } = useKingdomScreen();
  const focusParam = params.focus;
  const initialFocus =
    focusParam && (KINGDOM_BUILDING_IDS as readonly string[]).includes(focusParam)
      ? (focusParam as KingdomBuildingId)
      : null;
  const [buildingConfirm, setBuildingConfirm] = useState<KingdomBuildingId | null>(initialFocus);

  if (!kingdom) {
    return (
      <Screen>
        <Body muted>Chargement bastion…</Body>
      </Screen>
    );
  }

  return (
    <Screen style={{ flex: 1, paddingTop: spacing.md }}>
      <RpgScreenHeader
        title="Bâtiments du bastion"
        subtitle="Toutes les améliorations permanentes — or uniquement."
        onBack={() => router.back()}
      />
      {msg ? <Body muted>{msg}</Body> : null}
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingBottom: spacing.xxl }}>
        {kingdom.buildings.map((b) => (
          <BuildingUpgradeCard
            key={b.id}
            label={b.label}
            levelLabel={b.levelLabel}
            level={b.level}
            effectSummary={b.effectSummary}
            nextLevel={b.nextLevel}
            upgradeCost={b.upgradeCost}
            canUpgrade={b.canUpgrade}
            busy={busy}
            confirmOpen={buildingConfirm === b.id}
            onRequestUpgrade={() => setBuildingConfirm(b.id)}
            onCancelConfirm={() => setBuildingConfirm(null)}
            onConfirm={() =>
              runKingdom(async (db) => {
                const r = await confirmBuildingUpgrade(db, b.id, b.level);
                setBuildingConfirm(null);
                return { message: r.message };
              })
            }
          />
        ))}
      </ScrollView>
    </Screen>
  );
}