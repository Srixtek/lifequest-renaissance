import { useState } from 'react';
import { useRouter } from 'expo-router';
import { Body, Button, Screen } from '@/src/design-system/ui';
import { RpgScreenHeader } from '@/src/design-system/ux/RpgScreenHeader';
import { spacing } from '@/src/design-system/theme';
import { confirmBuildingUpgrade, startTrainingCombat } from '@/src/domain/services/kingdomService';
import { useKingdomScreen } from '@/src/design-system/kingdom/useKingdomScreen';
import { isTrainingCombatActive } from '@/src/design-system/kingdom/kingdomTrainingUi';
import { BuildingUpgradeCard } from '@/src/design-system/kingdom/BuildingUpgradeCard';

export default function KingdomTrainingScreen() {
  const router = useRouter();
  const { kingdom, msg, busy, runKingdom } = useKingdomScreen();
  const [buildingConfirm, setBuildingConfirm] = useState(false);

  if (!kingdom) {
    return (
      <Screen>
        <Body muted>Chargement…</Body>
      </Screen>
    );
  }

  const b = kingdom.buildings.find((x) => x.id === 'training');
  if (!b) {
    return (
      <Screen>
        <Body muted>Cour d&apos;entraînement introuvable.</Body>
      </Screen>
    );
  }

  const hasTraining = isTrainingCombatActive(kingdom.combat);
  const trainingReady = b.level >= 1;

  return (
    <Screen style={{ paddingTop: spacing.md }}>
      <RpgScreenHeader
        title="Entraînement"
        subtitle="Combat sans or ni progression campagne — améliore la cour puis lance une session."
        onBack={() => router.back()}
      />
      {msg ? <Body muted>{msg}</Body> : null}
      <BuildingUpgradeCard
        buildingId="training"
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
      {hasTraining ? (
        <>
          <Body muted>Session en cours — reprends sur l&apos;écran combat.</Body>
          <Button label="Ouvrir le combat" onPress={() => router.push('/kingdom/combat')} />
        </>
      ) : (
        <Button
          label="Commencer l'entraînement"
          disabled={busy || !trainingReady}
          onPress={() =>
            runKingdom(async (db) => {
              const r = await startTrainingCombat(db);
              if (r.ok) router.push('/kingdom/combat');
              return { message: r.message };
            })
          }
        />
      )}
      {!trainingReady ? (
        <Body muted>Construis la cour d&apos;entraînement au niveau 1 pour débloquer les combats d&apos;entraînement.</Body>
      ) : null}
    </Screen>
  );
}