import { useState } from 'react';
import { View } from 'react-native';
import { useRouter } from 'expo-router';
import { Body, Button, Chip, Screen, SecondaryLink } from '@/src/design-system/ui';
import { CompactScreenHeader } from '@/src/design-system/ux/CompactScreenHeader';
import { spacing, typography, useThemedStyles } from '@/src/design-system/theme';
import { MIST_WOLF_ID, THORN_GUARDIAN_ID, type ArenaEnemyId } from '@/src/data/content/kingdom';
import { dismissCombat, startCombat } from '@/src/domain/services/kingdomService';
import { useKingdomScreen } from '@/src/design-system/kingdom/useKingdomScreen';

export default function KingdomArenaScreen() {
  const router = useRouter();
  const { kingdom, msg, busy, runKingdom } = useKingdomScreen();
  const [pickedEnemy, setPickedEnemy] = useState<ArenaEnemyId>(THORN_GUARDIAN_ID);
  const styles = useThemedStyles((colors) => ({
    section: { ...typography.label, color: colors.gold, marginTop: spacing.md },
    enemyRow: { flexDirection: 'row', flexWrap: 'wrap', marginBottom: spacing.sm, gap: spacing.xs },
  }));

  if (!kingdom) {
    return (
      <Screen>
        <Body muted>Chargement arène…</Body>
      </Screen>
    );
  }

  const campaignBlocksArena =
    kingdom.combat.combatMode === 'campaign' && kingdom.combat.active && !kingdom.combat.outcome;
  const arenaOutcomePending =
    kingdom.combat.combatMode === 'arena' && !kingdom.combat.active && !!kingdom.combat.outcome;
  const arenaActive = kingdom.combat.combatMode === 'arena' && kingdom.combat.active;

  if (campaignBlocksArena) {
    return (
      <Screen style={{ paddingTop: spacing.md }}>
        <CompactScreenHeader
          title="Arène"
          trailing={<SecondaryLink label="Retour" onPress={() => router.back()} />}
        />
        <Body muted>Une étape de campagne est en cours — termine-la d&apos;abord.</Body>
        <Button label="Ouvrir la campagne" onPress={() => router.push('/kingdom/campaign')} />
      </Screen>
    );
  }

  if (arenaActive || (kingdom.combat.combatMode === 'arena' && kingdom.combat.outcome)) {
    return (
      <Screen style={{ paddingTop: spacing.md }}>
        <CompactScreenHeader title="Arène" trailing={<SecondaryLink label="Retour" onPress={() => router.back()} />} />
        <Body muted>Combat arène — écran dédié.</Body>
        <Button label="Reprendre" onPress={() => router.push('/kingdom/combat')} />
      </Screen>
    );
  }

  return (
    <Screen style={{ paddingTop: spacing.md }}>
      <CompactScreenHeader
        title="Arène"
        subtitle="Choisis un adversaire — récompenses limitées."
        trailing={<SecondaryLink label="Retour" onPress={() => router.back()} />}
      />
      {msg ? <Body muted>{msg}</Body> : null}
      {arenaOutcomePending ? (
        <View style={{ gap: spacing.xs, marginBottom: spacing.sm }}>
          <Body muted>Dernier résultat en attente.</Body>
          <Button
            label="Fermer le dernier résultat"
            variant="ghost"
            compact
            onPress={() =>
              runKingdom(async (db) => {
                await dismissCombat(db);
                return { message: 'Arène prête pour un nouveau défi.' };
              })
            }
          />
        </View>
      ) : null}
      <Body muted>Pour t&apos;entraîner sans récompense, utilise la cour d&apos;entraînement.</Body>
      <View style={styles.enemyRow}>
        {kingdom.enemies.map((e) => (
          <Chip
            key={e.id}
            label={`${e.name} (${e.baseHp} PV)`}
            selected={pickedEnemy === e.id}
            onPress={() => setPickedEnemy(e.id as ArenaEnemyId)}
          />
        ))}
      </View>
      <Button
        label="Engager le combat"
        onPress={() =>
          runKingdom(async (db) => {
            const r = await startCombat(db, pickedEnemy);
            if (r.ok) router.push('/kingdom/combat');
            return { message: r.message };
          })
        }
        disabled={busy}
      />
    </Screen>
  );
}