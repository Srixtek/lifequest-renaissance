import { useMemo } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { Screen } from '@/src/design-system/ui';
import { CombatPanel } from '@/src/design-system/CombatPanel';
import { GlobalRewardOverlay } from '@/src/design-system/GlobalRewardOverlay';
import { createInitialCombat, combatStatsFromBonuses } from '@/src/domain/combat/combatEngine';
import { spacing, typography } from '@/src/design-system/theme';

/** Harness isolé (hors nav prod) pour QA visuelle composants RN — __DEV__ / outils uniquement. */
export default function VisualPreviewScreen() {
  const stats = useMemo(
    () => combatStatsFromBonuses({ forgeLevel: 1, bastionLevel: 1, rempartsLevel: 0, trainingLevel: 0 }, 'rodeur'),
    [],
  );
  const combat = useMemo(() => {
    const base = createInitialCombat(stats, 'thorn_guardian');
    return {
      ...base,
      active: true,
      updatedAt: '2026-12-01T00:44:00.000Z',
      fxSequence: [{ kind: 'player_strike' as const }, { kind: 'enemy_strike' as const, damage: 4 }],
    };
  }, [stats]);

  if (!__DEV__) {
    return (
      <Screen>
        <Text style={{ ...typography.body, color: '#999' }}>Aperçu visuel réservé au mode développement.</Text>
      </Screen>
    );
  }

  return (
    <Screen style={{ paddingTop: spacing.md }}>
      <Text style={{ ...typography.title, marginBottom: spacing.sm }}>QA visuelle V1-09F</Text>
      <Text style={{ ...typography.caption, color: '#8a9a94', marginBottom: spacing.md }}>
        Fixtures statiques — pas de navigation production. Expo web peut échouer sur wa-sqlite.wasm ; utiliser Android ou export natif.
      </Text>
      <ScrollView nestedScrollEnabled>
        <View style={{ marginBottom: spacing.lg }}>
          <CombatPanel
            combat={combat}
            classId="rodeur"
            skillLabel="Tir précis"
            skillReady
            potionsLeft={2}
            potionStocks={{ potion_heal: 1, potion_focus: 0, potion_guard: 2 }}
            busy={false}
            onAttack={() => undefined}
            onDefend={() => undefined}
            onSkill={() => undefined}
            combatMode="arena"
          />
        </View>
      </ScrollView>
      <GlobalRewardOverlay />
    </Screen>
  );
}