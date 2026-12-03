import { ScrollView, Text, View } from 'react-native';
import { BuildingSceneArt } from '../design-system/art/BuildingSceneArt';
import { RegionCombatBackdropArt } from '../design-system/art/RegionCombatBackdropArt';
import { ELORIA_REGIONS } from '../data/content/eloriaCampaign';
import { spacing, typography } from '../design-system/theme';

const BUILDINGS = ['bastion', 'forge', 'remparts', 'training'] as const;

/** Planches 12 bâtiments × 3 niveaux + 10 décors région — rendu composants prod (R3-E). */
export function VisualRpgCompositionPlates() {
  return (
    <ScrollView testID="visual-qa-marker-rpg-plates" contentContainerStyle={{ gap: spacing.md, paddingBottom: spacing.xl }}>
      <Text style={typography.title}>Bâtiments (compositions)</Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
        {BUILDINGS.map((b) =>
          ([0, 1, 2] as const).map((lv) => (
            <View key={`${b}-${lv}`} style={{ alignItems: 'center', width: 108 }}>
              <BuildingSceneArt buildingId={b} level={lv} width={100} height={72} />
              <Text style={typography.caption}>
                {b} · {lv}
              </Text>
            </View>
          )),
        )}
      </View>
      <Text style={typography.title}>Décors combat (10 régions)</Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
        {ELORIA_REGIONS.map((r) => (
          <View key={r.id} style={{ alignItems: 'center', width: 120 }}>
            <RegionCombatBackdropArt regionId={r.id} width={112} height={64} />
            <Text style={typography.caption} numberOfLines={1}>
              {r.name}
            </Text>
          </View>
        ))}
      </View>
    </ScrollView>
  );
}