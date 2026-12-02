import { useState } from 'react';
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

  const b = kingdom.buildings.find((x) => x.id === 'bastion');
  if (!b) {
    return (
      <Screen>
        <Body muted>Bâtiment bastion introuvable.</Body>
      </Screen>
    );
  }

  return (
    <Screen style={{ flex: 1, paddingTop: spacing.md }}>
      <RpgScreenHeader
        title="Bastion"
        subtitle="Amélioration permanente — or uniquement. Remparts, forge et entraînement ont leurs écrans dédiés."
        onBack={() => router.back()}
      />
      {msg ? <Body muted>{msg}</Body> : null}
      <BuildingUpgradeCard
        buildingId="bastion"
        label={b.label}
        levelLabel={b.levelLabel}
        level={b.level}
        maxLevel={b.maxLevel}
        effectSummary={b.effectSummary}
        nextEffectSummary={b.nextEffectSummary}
        nextLevel={b.nextLevel}
        upgradeCost={b.upgradeCost}
        canUpgrade={b.canUpgrade}
        busy={busy}
        confirmOpen={buildingConfirm === 'bastion'}
        onRequestUpgrade={() => setBuildingConfirm('bastion')}
        onCancelConfirm={() => setBuildingConfirm(null)}
        onConfirm={() =>
          runKingdom(async (db) => {
            const r = await confirmBuildingUpgrade(db, b.id, b.level);
            setBuildingConfirm(null);
            return { message: r.message };
          })
        }
      />
    </Screen>
  );
}