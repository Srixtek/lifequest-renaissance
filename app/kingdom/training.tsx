import { useRouter } from 'expo-router';
import { Body, Button, Screen, SecondaryLink } from '@/src/design-system/ui';
import { CompactScreenHeader } from '@/src/design-system/ux/CompactScreenHeader';
import { spacing } from '@/src/design-system/theme';
import { startTrainingCombat } from '@/src/domain/services/kingdomService';
import { useKingdomScreen } from '@/src/design-system/kingdom/useKingdomScreen';

export default function KingdomTrainingScreen() {
  const router = useRouter();
  const { kingdom, msg, busy, runKingdom } = useKingdomScreen();

  if (!kingdom) {
    return (
      <Screen>
        <Body muted>Chargement…</Body>
      </Screen>
    );
  }

  const hasTraining =
    kingdom.combat.combatMode === 'training' && (kingdom.combat.active || !!kingdom.combat.outcome);

  return (
    <Screen style={{ paddingTop: spacing.md }}>
      <CompactScreenHeader
        title="Entraînement"
        subtitle="Combat sans or ni progression campagne."
        trailing={<SecondaryLink label="Retour" onPress={() => router.back()} />}
      />
      {msg ? <Body muted>{msg}</Body> : null}
      {hasTraining ? (
        <>
          <Body muted>Session en cours — reprends sur l&apos;écran combat.</Body>
          <Button label="Ouvrir le combat" onPress={() => router.push('/kingdom/combat')} />
        </>
      ) : (
        <Button
          label="Commencer l'entraînement"
          disabled={busy}
          onPress={() =>
            runKingdom(async (db) => {
              const r = await startTrainingCombat(db);
              if (r.ok) router.push('/kingdom/combat');
              return { message: r.message };
            })
          }
        />
      )}
      <Button label="Arène officielle" variant="secondary" compact onPress={() => router.push('/kingdom/arena')} />
    </Screen>
  );
}