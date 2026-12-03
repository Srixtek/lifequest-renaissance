import { useState } from 'react';
import { FlatList, Text, View } from 'react-native';
import { BuildingUpgradeCard } from '../design-system/kingdom/BuildingUpgradeCard';
import { EquipmentItemArt } from '../design-system/art/equipment/EquipmentItemArt';
import { Chip } from '../design-system/ui';
import { ItemTile } from '../design-system/ux/ItemTile';
import { spacing, typography, useThemedStyles } from '../design-system/theme';
import {
  FORGE_RARITY_LABELS,
  type ForgeFilterSlot,
  type ForgeRarity,
} from '../data/content/forgeEquipmentCatalog';
import { useContainerGridColumns } from '../design-system/ux/adaptiveGrid';
import { fixtureForgeDashboard } from './visualFixtures';

const NOOP = () => undefined;

/** Forge sans SQLite — présentation prod (V1-10H-R3). */
export function ForgeEquipmentFixturePanel() {
  const { columns, onGridLayout } = useContainerGridColumns();
  const [filter, setFilter] = useState<ForgeFilterSlot>('all');
  const dash = fixtureForgeDashboard(filter);
  const styles = useThemedStyles((colors) => ({
    title: { ...typography.subtitle, color: colors.gold, marginBottom: spacing.xs },
    meta: { ...typography.caption, color: colors.muted, marginBottom: spacing.sm, lineHeight: 18 },
    filters: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs, marginBottom: spacing.sm },
    tabRow: { flexDirection: 'row', gap: spacing.xs, marginBottom: spacing.sm },
  }));

  return (
    <View onLayout={({ nativeEvent }) => onGridLayout(nativeEvent.layout.width)} testID="visual-qa-marker-forge">
      <BuildingUpgradeCard
        buildingId="forge"
        label="Forge"
        levelLabel="Atelier maîtrisé"
        level={dash.forgeLv}
        maxLevel={2}
        effectSummary="Dégâts +8"
        nextEffectSummary={null}
        nextLevel={null}
        upgradeCost={null}
        canUpgrade={false}
        busy={false}
        confirmOpen={false}
        onRequestUpgrade={NOOP}
        onConfirm={NOOP}
        onCancelConfirm={NOOP}
      />
      <Text style={styles.title}>Atelier</Text>
      <Text style={styles.meta}>
        {dash.gold} or · {dash.shards} éclats · Forge niv. {dash.forgeLv}
      </Text>
      <View style={styles.tabRow}>
        <Chip label="Équipements" selected onPress={NOOP} />
        <Chip label="Potions" selected={false} onPress={NOOP} />
      </View>
      <View style={styles.filters}>
        {(['all', 'hand', 'body', 'trinket', 'head', 'feet'] as const).map((f) => (
          <Chip
            key={f}
            label={
              f === 'all'
                ? 'Tout'
                : f === 'hand'
                  ? 'Armes'
                  : f === 'body'
                    ? 'Armures'
                    : f === 'trinket'
                      ? 'Charmes'
                      : f === 'head'
                        ? 'Tête'
                        : 'Pieds'
            }
            selected={filter === f}
            onPress={() => setFilter(f)}
          />
        ))}
      </View>
      <FlatList
        data={dash.recipes}
        key={columns}
        numColumns={columns}
        scrollEnabled={false}
        keyExtractor={(r) => r.catalogId}
        columnWrapperStyle={columns > 1 ? { gap: spacing.xs, marginBottom: spacing.xs } : undefined}
        testID="visual-qa-marker-forge-scroll-end"
        renderItem={({ item: r }) => (
          <View style={{ flex: 1, maxWidth: columns > 1 ? `${100 / columns}%` : '100%' }}>
            <ItemTile
              label={r.name}
              sublabel={r.owned ? `+${r.upgradeLevel}` : FORGE_RARITY_LABELS[r.rarity as ForgeRarity]}
              badge={r.owned ? 'Possédé' : undefined}
              art={<EquipmentItemArt catalogId={r.catalogId} size={40} />}
              onPress={NOOP}
              testID={`forge-tile-${r.catalogId}`}
            />
          </View>
        )}
      />
    </View>
  );
}