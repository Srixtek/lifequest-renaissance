import { useState } from 'react';
import { useRouter } from 'expo-router';
import { Body, Screen } from '@/src/design-system/ui';
import { RpgScreenHeader } from '@/src/design-system/ux/RpgScreenHeader';
import { spacing } from '@/src/design-system/theme';
import { confirmBuildingUpgrade } from '@/src/domain/services/kingdomService';
import { useKingdomScreen } from '@/src/design-system/kingdom/useKingdomScreen';
import { BuildingUpgradeCard } from '@/src/design-system/kingdom/BuildingUpgradeCard';

export default function KingdomRempartsScreen() {
  const router = useRouter();
  const { kingdom, msg, busy, runKingdom } = useKingdomScreen();
  const [buildingConfirm, setBuildingConfirm] = useState(false);

  if (!kingdom) {
    return (
      <Screen>
        <Body muted>Chargement des remparts…</Body>
      </Screen>
    );
  }

  const b = kingdom.buildings.find((x) => x.id === 'remparts');
  if (!b) {
    return (
      <Screen>
        <Body muted>Remparts introuvables.</Body>
      </Screen>
    );
  }

  return (
    <Screen style={{ paddingTop: spacing.md }}>
      <RpgScreenHeader
        title="Remparts"
        subtitle="Défense passive du royaume — or uniquement."
        onBack={() => router.back()}
      />
      {msg ? <Body muted>{msg}</Body> : null}
      <BuildingUpgradeCard
        buildingId="remparts"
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
        confirmOpen={buildingConfirm}
        onRequestUpgrade={() => setBuildingConfirm(true)}
        onCancelConfirm={() => setBuildingConfirm(false)}
        onConfirm={() =>
          runKingdom(async (db) => {
            const r = await confirmBuildingUpgrade(db, b.id, b.level);
            setBuildingConfirm(false);
            return { message: r.message };
          })
        }
      />
    </Screen>
  );
}