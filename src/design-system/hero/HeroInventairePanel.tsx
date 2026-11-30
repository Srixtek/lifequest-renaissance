import { useMemo, useState } from 'react';
import { FlatList, Text, View } from 'react-native';
import { Body } from '../ui';
import { FantasyPanel } from '../FantasyPanel';
import { spacing, typography, useThemedStyles } from '../theme';
import { ItemTile } from '../ux/ItemTile';
import { DetailSheet } from '../ux/DetailSheet';
import { UXEmptyState } from '../ux/EmptyErrorStates';
import {
  effectiveForgeStats,
  FORGE_EQUIPMENT_BY_ID,
  forgeResaleGold,
  EQUIP_SLOT_LABELS,
  type ForgeEquipSlot,
} from '../../data/content/forgeEquipmentCatalog';
import { EquipmentItemArt } from '../art/equipment/EquipmentItemArt';
import type { ForgedEquipmentRow } from '../../data/db/repositories/forgeEquipmentRepo';
import type { EquipmentSlot } from '../../domain/models/types';
import type { ForgeSellConfirmation } from '../../domain/services/forgeEquipmentService';

type Props = {
  forged: ForgedEquipmentRow[];
  equipment: EquipmentSlot[];
  busy: boolean;
  pendingSlot: ForgeEquipSlot | null;
  onEquip: (catalogId: string) => void;
  onSell: (catalogId: string, expected: ForgeSellConfirmation) => void;
  resaleByCatalog: Record<string, number>;
  onToggleFavorite: (catalogId: string) => void;
  onToggleProtected: (catalogId: string) => void;
  onClearPendingSlot?: () => void;
};

const GRID_COLUMNS = 4;

export function HeroInventairePanel({
  forged,
  equipment,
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
  const [confirmSell, setConfirmSell] = useState(false);
  const styles = useThemedStyles((colors) => ({
    hint: { ...typography.caption, color: colors.muted, marginBottom: spacing.sm },
    grid: { marginTop: spacing.xs },
  }));

  const visibleForged = useMemo(
    () =>
      pendingSlot
        ? forged.filter((row) => FORGE_EQUIPMENT_BY_ID[row.catalogId]?.slot === pendingSlot)
        : forged,
    [forged, pendingSlot],
  );

  const detailRow = detailId ? forged.find((f) => f.catalogId === detailId) ?? null : null;
  const detailDef = detailId ? FORGE_EQUIPMENT_BY_ID[detailId] : null;

  if (forged.length === 0) {
    return (
      <UXEmptyState
        title="Inventaire vide"
        hint="Visite la forge au Royaume pour forger ta première pièce."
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
    detailId && detailRow && detailDef
      ? resaleByCatalog[detailId] ?? forgeResaleGold(detailDef, detailRow.upgradeLevel)
      : 0;

  return (
    <View style={{ flex: 1 }}>
      <Text style={styles.hint}>
        {pendingSlot
          ? `Sélection pour : ${EQUIP_SLOT_LABELS[pendingSlot]} — seules les pièces compatibles sont affichées.`
          : 'Grille carrée — touche une pièce pour ouvrir la fiche (équiper, favori, protection, revente).'}
      </Text>
      <FlatList
        data={visibleForged}
        keyExtractor={(item) => item.catalogId}
        numColumns={GRID_COLUMNS}
        scrollEnabled={false}
        style={styles.grid}
        columnWrapperStyle={{ gap: spacing.xs, marginBottom: spacing.xs }}
        renderItem={({ item }) => {
          const def = FORGE_EQUIPMENT_BY_ID[item.catalogId];
          if (!def) return null;
          const equipped = equipment.some((e) => e.itemId === item.catalogId);
          const st = effectiveForgeStats(def, item.upgradeLevel);
          const statLine =
            [
              st.attack ? `+${st.attack} att` : null,
              st.hp ? `+${st.hp} PV` : null,
              st.defense ? `+${st.defense} déf` : null,
            ]
              .filter(Boolean)
              .join(' · ') || '—';
          return (
            <View style={{ flex: 1, maxWidth: `${100 / GRID_COLUMNS}%` }}>
              <ItemTile
                label={def.name}
                sublabel={`+${item.upgradeLevel}`}
                highlight={item.isFavorite}
                selected={equipped}
                badge={equipped ? 'Équipé' : item.isProtected ? 'Protégé' : undefined}
                art={<EquipmentItemArt catalogId={item.catalogId} size={44} highlight={item.isFavorite} />}
                onPress={() => {
                  setConfirmSell(false);
                  setDetailId(item.catalogId);
                }}
                testID={`inv-tile-${item.catalogId}`}
              />
              <Text style={{ ...typography.caption, fontSize: 9, color: '#8a8070', textAlign: 'center' }} numberOfLines={1}>
                {statLine}
              </Text>
            </View>
          );
        }}
      />

      {detailDef && detailRow ? (
        <DetailSheet
          visible={!!detailId}
          title={`${detailDef.name} (+${detailRow.upgradeLevel})`}
          subtitle={`${EQUIP_SLOT_LABELS[detailDef.slot]} · cycle ${detailRow.acquisitionCycleId.slice(-6)}`}
          onClose={() => {
            setDetailId(null);
            setConfirmSell(false);
          }}
          actions={[
            {
              label: detailEquipped ? 'Déjà équipé' : 'Équiper',
              disabled: busy || detailEquipped,
              onPress: () => {
                onEquip(detailId!);
                setDetailId(null);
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
                    label: confirmSell ? `Confirmer vente (+${detailResale} or)` : `Vendre (+${detailResale} or)`,
                    variant: confirmSell ? ('primary' as const) : ('ghost' as const),
                    disabled: busy,
                    onPress: () => {
                      if (!confirmSell) {
                        setConfirmSell(true);
                        return;
                      }
                      onSell(detailId!, {
                        expectedUpgradeLevel: detailRow.upgradeLevel,
                        expectedAcquisitionCycleId: detailRow.acquisitionCycleId,
                        expectedResaleGold: detailResale,
                      });
                      setDetailId(null);
                      setConfirmSell(false);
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
          </FantasyPanel>
        </DetailSheet>
      ) : null}
    </View>
  );
}