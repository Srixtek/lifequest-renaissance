import { useRouter } from 'expo-router';
import { Body, Button, Screen } from '@/src/design-system/ui';
import { RpgScreenHeader } from '@/src/design-system/ux/RpgScreenHeader';
import { spacing } from '@/src/design-system/theme';
import { startTrainingCombat } from '@/src/domain/services/kingdomService';
import { useKingdomScreen } from '@/src/design-system/kingdom/useKingdomScreen';
import { isTrainingCombatActive } from '@/src/design-system/kingdom/kingdomTrainingUi';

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

  const hasTraining = isTrainingCombatActive(kingdom.combat);

  return (
    <Screen style={{ paddingTop: spacing.md }}>
      <RpgScreenHeader
        title="Entraînement"
        subtitle="Combat sans or ni progression campagne."
        onBack={() => router.back()}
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