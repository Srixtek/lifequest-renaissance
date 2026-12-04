import { useMemo, useRef, useState } from 'react';
import { FlatList, Pressable, ScrollView, Text, View } from 'react-native';
import { Body, Chip } from '../ui';
import { FantasyPanel } from '../FantasyPanel';
import { spacing, typography, useThemedStyles } from '../theme';
import { ItemTile } from '../ux/ItemTile';
import { DetailSheet } from '../ux/DetailSheet';
import { UXEmptyState } from '../ux/EmptyErrorStates';
import { useContainerGridColumns } from '../ux/adaptiveGrid';
import {
  effectiveForgeStats,
  FORGE_EQUIPMENT_BY_ID,
  EQUIP_SLOT_LABELS,
  type ForgeEquipSlot,
} from '../../data/content/forgeEquipmentCatalog';
import { EquipmentItemArt } from '../art/equipment/EquipmentItemArt';
import { CombatPotionArt } from '../art/equipment/CombatPotionArt';
import type { ForgedEquipmentRow } from '../../data/db/repositories/forgeEquipmentRepo';
import type { EquipmentSlot, InventoryItem } from '../../domain/models/types';
import type { ForgeSellConfirmation } from '../../domain/services/forgeEquipmentService';
import { COMBAT_POTION_BY_ID, COMBAT_POTIONS, type CombatPotionId } from '../../data/content/combatPotions';
import { GameIcon } from '../GameIcon';
import type { EloriaIconId } from '../gameIconRegistry';

type Props = {
  forged: ForgedEquipmentRow[];
  equipment: EquipmentSlot[];
  inventory: InventoryItem[];
  busy: boolean;
  pendingSlot: ForgeEquipSlot | null;
  onEquip: (catalogId: string) => Promise<boolean>;
  onSell: (catalogId: string, expected: ForgeSellConfirmation) => Promise<boolean>;
  resaleByCatalog: Record<string, number>;
  onToggleFavorite: (catalogId: string) => void;
  onToggleProtected: (catalogId: string) => void;
  onClearPendingSlot?: () => void;
};

type InvFilter = 'all' | 'potions' | 'favorites' | ForgeEquipSlot;

type GridRow =
  | { kind: 'forge'; key: string; row: ForgedEquipmentRow }
  | { kind: 'potion'; key: string; potionId: CombatPotionId; quantity: number };

export function HeroInventairePanel({
  forged,
  equipment,
  inventory,
  busy,
  pendingSlot,
  onEquip,
  onSell,
  resaleByCatalog,
  onToggleFavorite,
  onToggleProtected,
  onClearPendingSlot,
}: Props) {
  const [detailId, setDetailId] = useState<string | null>(null);
  const [detailPotion, setDetailPotion] = useState<CombatPotionId | null>(null);
  const [confirmSell, setConfirmSell] = useState(false);
  const sellFrozen = useRef<ForgeSellConfirmation | null>(null);
  const sellBusy = useRef(false);
  const [filter, setFilter] = useState<InvFilter>(pendingSlot ?? 'all');
  const { columns, onGridLayout } = useContainerGridColumns();
  const styles = useThemedStyles((colors) => ({
    hint: { ...typography.caption, color: colors.muted, marginBottom: spacing.sm },
    filters: { marginBottom: spacing.sm },
    filterChip: {
      minWidth: 48,
      minHeight: 48,
      alignItems: 'center',
      justifyContent: 'center',
      borderRadius: 10,
      borderWidth: 1,
      borderColor: colors.line,
      paddingHorizontal: spacing.sm,
    },
    filterChipOn: { borderColor: colors.gold, backgroundColor: colors.cardHighlight },
    filterLabel: { ...typography.caption, color: colors.muted },
    filterLabelOn: { color: colors.goldBright, fontWeight: '700' },
    grid: { marginTop: spacing.xs },
  }));

  const potionQty = useMemo(() => {
    const map = new Map<CombatPotionId, number>();
    for (const p of COMBAT_POTIONS) map.set(p.id, 0);
    for (const row of inventory) {
      if (map.has(row.itemId as CombatPotionId)) {
        map.set(row.itemId as CombatPotionId, row.quantity);
      }
    }
    return map;
  }, [inventory]);

  const visibleForged = useMemo(() => {
    let list = forged;
    if (pendingSlot) {
      list = list.filter((row) => FORGE_EQUIPMENT_BY_ID[row.catalogId]?.slot === pendingSlot);
    } else if (filter !== 'all' && filter !== 'potions' && filter !== 'favorites') {
      list = list.filter((row) => FORGE_EQUIPMENT_BY_ID[row.catalogId]?.slot === filter);
    } else if (filter === 'favorites') {
      list = list.filter((row) => row.isFavorite);
    }
    return list;
  }, [forged, pendingSlot, filter]);

  const gridRows: GridRow[] = useMemo(() => {
    const showPotions = !pendingSlot && (filter === 'all' || filter === 'potions');
    const potionRows: GridRow[] = showPotions
      ? COMBAT_POTIONS.filter((p) => (potionQty.get(p.id) ?? 0) > 0).map((p) => ({
          kind: 'potion',
          key: `pot-${p.id}`,
          potionId: p.id,
          quantity: potionQty.get(p.id) ?? 0,
        }))
      : [];
    const gearRows: GridRow[] =
      filter === 'potions'
        ? []
        : visibleForged.map((row) => ({ kind: 'forge', key: `eq-${row.catalogId}`, row }));
    return [...potionRows, ...gearRows];
  }, [visibleForged, filter, pendingSlot, potionQty]);

  const detailRow = detailId ? forged.find((f) => f.catalogId === detailId) ?? null : null;
  const detailDef = detailId ? FORGE_EQUIPMENT_BY_ID[detailId] : null;

  const equippedInSlot = useMemo(() => {
    if (!detailDef) return null;
    const slotItem = equipment.find((e) => {
      if (!e.itemId) return false;
      return FORGE_EQUIPMENT_BY_ID[e.itemId]?.slot === detailDef.slot;
    });
    if (!slotItem?.itemId || slotItem.itemId === detailId) return null;
    const row = forged.find((f) => f.catalogId === slotItem.itemId);
    const def = FORGE_EQUIPMENT_BY_ID[slotItem.itemId];
    if (!row || !def) return null;
    return { row, def };
  }, [detailDef, detailId, equipment, forged]);

  if (forged.length === 0 && [...potionQty.values()].every((q) => q <= 0)) {
    return (
      <UXEmptyState
        title="Inventaire vide"
        hint="Visite la forge au Royaume pour forger ta première pièce ou brasser une potion."
      />
    );
  }

  if (pendingSlot && visibleForged.length === 0) {
    return (
      <UXEmptyState
        title={`Aucune pièce pour ${EQUIP_SLOT_LABELS[pendingSlot]}`}
        hint="Forge au Royaume ou annule le filtre d'emplacement."
        actionLabel="Annuler le filtre"
        onAction={onClearPendingSlot}
      />
    );
  }

  const detailEquipped = detailId ? equipment.some((e) => e.itemId === detailId) : false;
  const detailResale =
    detailId && detailRow && detailDef && resaleByCatalog[detailId] != null ? resaleByCatalog[detailId] : 0;

  const closeDetail = () => {
    setDetailId(null);
    setDetailPotion(null);
    setConfirmSell(false);
    sellFrozen.current = null;
  };

  const filterChips: { id: InvFilter; icon: EloriaIconId; accessibilityLabel: string }[] = pendingSlot
    ? []
    : [
        { id: 'all', icon: 'filter_all', accessibilityLabel: 'Tout' },
        { id: 'potions', icon: 'filter_potions', accessibilityLabel: 'Potions' },
        { id: 'favorites', icon: 'filter_favorites', accessibilityLabel: 'Favoris' },
        { id: 'hand', icon: 'filter_hand', accessibilityLabel: 'Armes' },
        { id: 'body', icon: 'filter_body', accessibilityLabel: 'Armures' },
        { id: 'trinket', icon: 'filter_trinket', accessibilityLabel: 'Charmes' },
        { id: 'head', icon: 'filter_head', accessibilityLabel: 'Tête' },
        { id: 'feet', icon: 'filter_feet', accessibilityLabel: 'Pieds' },
      ];

  const statDeltaLine = (() => {
    if (!detailDef || !detailRow) return null;
    const next = effectiveForgeStats(detailDef, detailRow.upgradeLevel);
    const cur = equippedInSlot ? effectiveForgeStats(equippedInSlot.def, equippedInSlot.row.upgradeLevel) : null;
  const fmt = (key: 'attack' | 'hp' | 'defense' | 'concentration', label: string) => {
      const n = next[key] ?? 0;
      const c = cur?.[key] ?? 0;
      const d = n - c;
      if (!cur && n <= 0) return null;
      if (!cur) return `+${n} ${label}`;
      if (d === 0) return null;
      return `${d > 0 ? '+' : ''}${d} ${label}`;
    };
    const parts = [
      fmt('attack', 'att'),
      fmt('hp', 'PV'),
      fmt('defense', 'déf'),
      fmt('concentration', 'conc'),
    ].filter(Boolean);
    return parts.length ? (cur ? `Vs équipé : ${parts.join(' · ')}` : `Bonus : ${parts.join(' · ')}`) : null;
  })();

  return (
    <View
      style={{ flex: 1 }}
      onLayout={({ nativeEvent }) => onGridLayout(nativeEvent.layout.width)}
    >
      <Text style={styles.hint}>
        {pendingSlot
          ? `Sélection pour : ${EQUIP_SLOT_LABELS[pendingSlot]} — pièces compatibles uniquement.`
          : 'Touche une tuile pour la fiche. Vente en deux confirmations (montant figé).'}
      </Text>
      {filterChips.length > 0 ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.filters} contentContainerStyle={{ gap: spacing.xs, paddingVertical: 2 }}>
          {filterChips.map((c) => {
            const on = filter === c.id;
            return (
              <Pressable
                key={c.id}
                accessibilityRole="button"
                accessibilityLabel={c.accessibilityLabel}
                accessibilityState={{ selected: on }}
                onPress={() => setFilter(c.id)}
                style={[styles.filterChip, on && styles.filterChipOn]}
              >
                <GameIcon id={c.icon} size={22} accessibilityLabel={c.accessibilityLabel} />
                {on ? (
                  <Text style={[styles.filterLabel, styles.filterLabelOn]} numberOfLines={1}>
                    {c.accessibilityLabel}
                  </Text>
                ) : null}
              </Pressable>
            );
          })}
        </ScrollView>
      ) : null}
      <FlatList
        data={gridRows}
        key={columns}
        keyExtractor={(item) => item.key}
        numColumns={columns}
        scrollEnabled={false}
        style={styles.grid}
        columnWrapperStyle={columns > 1 ? { gap: spacing.xs, marginBottom: spacing.xs } : undefined}
        renderItem={({ item }) => {
          const colStyle = { flex: 1, maxWidth: columns > 1 ? `${100 / columns}%` : '100%' };
          if (item.kind === 'potion') {
            const def = COMBAT_POTION_BY_ID[item.potionId];
            return (
              <View style={colStyle}>
                <ItemTile
                  compact
                  label={def.name}
                  sublabel={`×${item.quantity}`}
                  badge="Potion"
                  art={<CombatPotionArt potionId={item.potionId} size={42} />}
                  onPress={() => {
                    closeDetail();
                    setDetailPotion(item.potionId);
                  }}
                  testID={`inv-potion-${item.potionId}`}
                />
              </View>
            );
          }
          const row = item.row;
          const def = FORGE_EQUIPMENT_BY_ID[row.catalogId];
          if (!def) return null;
          const equipped = equipment.some((e) => e.itemId === row.catalogId);
          return (
            <View style={colStyle}>
              <ItemTile
                compact
                label={def.name}
                sublabel={`+${row.upgradeLevel}`}
                highlight={row.isFavorite}
                selected={equipped}
                badge={equipped ? 'Équipé' : row.isProtected ? 'Protégé' : undefined}
                art={<EquipmentItemArt catalogId={row.catalogId} size={48} highlight={row.isFavorite} />}
                onPress={() => {
                  setDetailPotion(null);
                  setConfirmSell(false);
                  sellFrozen.current = null;
                  setDetailId(row.catalogId);
                }}
                testID={`inv-tile-${row.catalogId}`}
              />
            </View>
          );
        }}
      />

      {detailDef && detailRow ? (
        <DetailSheet
          visible={!!detailId}
          title={`${detailDef.name} (+${detailRow.upgradeLevel})`}
          subtitle={EQUIP_SLOT_LABELS[detailDef.slot]}
          onClose={closeDetail}
          actions={[
            {
              label: detailEquipped ? 'Déjà équipé' : 'Équiper',
              disabled: busy || detailEquipped,
              onPress: () => {
                if (busy) return;
                void onEquip(detailId!).then((ok) => {
                  if (ok) closeDetail();
                });
              },
            },
            {
              label: detailRow.isFavorite ? 'Retirer des favoris' : 'Marquer favori',
              variant: 'secondary',
              disabled: busy,
              onPress: () => onToggleFavorite(detailId!),
            },
            {
              label: detailRow.isProtected ? 'Déprotéger' : 'Protéger',
              variant: 'ghost',
              disabled: busy,
              onPress: () => onToggleProtected(detailId!),
            },
            ...(detailResale > 0 && !detailRow.isProtected && !detailEquipped
              ? [
                  {
                    label: confirmSell
                      ? `Confirmer (+${sellFrozen.current?.expectedResaleGold ?? detailResale} or)`
                      : `Vendre (+${detailResale} or)`,
                    variant: confirmSell ? ('primary' as const) : ('ghost' as const),
                    disabled: busy,
                    onPress: () => {
                      if (busy || sellBusy.current) return;
                      if (!confirmSell) {
                        sellFrozen.current = {
                          expectedUpgradeLevel: detailRow.upgradeLevel,
                          expectedAcquisitionCycleId: detailRow.acquisitionCycleId,
                          expectedResaleGold: detailResale,
                        };
                        setConfirmSell(true);
                        return;
                      }
                      const frozen = sellFrozen.current;
                      if (!frozen) return;
                      sellBusy.current = true;
                      void onSell(detailId!, frozen)
                        .then((ok) => {
                          if (ok) closeDetail();
                          else setConfirmSell(false);
                        })
                        .finally(() => {
                          sellBusy.current = false;
                        });
                    },
                  },
                ]
              : []),
          ]}
        >
          <FantasyPanel>
            <EquipmentItemArt catalogId={detailId!} size={72} highlight={detailRow.isFavorite} />
            <Body>
              {(() => {
                const st = effectiveForgeStats(detailDef, detailRow.upgradeLevel);
                return [
                  st.attack ? `+${st.attack} attaque` : null,
                  st.hp ? `+${st.hp} PV` : null,
                  st.defense ? `+${st.defense} défense` : null,
                  st.concentration ? `+${st.concentration} concentration` : null,
                ]
                  .filter(Boolean)
                  .join(' · ') || 'Aucun bonus';
              })()}
            </Body>
            {statDeltaLine ? <Body muted>{statDeltaLine}</Body> : null}
          </FantasyPanel>
        </DetailSheet>
      ) : null}

      {detailPotion ? (
        <DetailSheet
          visible
          title={COMBAT_POTION_BY_ID[detailPotion].name}
          subtitle={`Stock : ×${potionQty.get(detailPotion) ?? 0}`}
          onClose={closeDetail}
          actions={[
            {
              label: 'Fermer',
              variant: 'secondary',
              onPress: closeDetail,
            },
          ]}
        >
          <Body muted>{COMBAT_POTION_BY_ID[detailPotion].description}</Body>
          <Body>Brasse des potions à la forge du Royaume. Consommation en combat uniquement.</Body>
        </DetailSheet>
      ) : null}
    </View>
  );
}