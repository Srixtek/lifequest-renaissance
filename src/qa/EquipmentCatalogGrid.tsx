import { ScrollView, Text, View } from 'react-native';
import { FORGE_EQUIPMENT, FORGE_RARITY_LABELS, type ForgeRarity } from '../data/content/forgeEquipmentCatalog';
import { EquipmentItemArt } from '../design-system/art/equipment/EquipmentItemArt';
import { ItemTile } from '../design-system/ux/ItemTile';
import { spacing, typography } from '../design-system/theme';

const NOOP = () => undefined;

/** Grille 31 équipements — capture R3 équipement explicite. */
export function EquipmentCatalogGrid() {
  return (
    <ScrollView testID="visual-qa-marker-equipment-31" contentContainerStyle={{ paddingBottom: spacing.lg }}>
      <Text style={typography.title}>Équipements Eloria</Text>
      <Text style={{ ...typography.caption, marginBottom: spacing.sm }}>31 pièces — illustration · rareté · famille</Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs }}>
        {FORGE_EQUIPMENT.map((def) => (
          <View key={def.id} style={{ width: '30%', minWidth: 96 }}>
            <ItemTile
              label={def.name}
              sublabel={FORGE_RARITY_LABELS[def.rarity as ForgeRarity]}
              art={<EquipmentItemArt catalogId={def.id} size={48} />}
              onPress={NOOP}
              testID={`eq-art-${def.id}`}
            />
          </View>
        ))}
      </View>
    </ScrollView>
  );
}