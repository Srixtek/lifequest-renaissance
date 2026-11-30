import { useState } from 'react';
import { FlatList, Text, View } from 'react-native';
import { Body, Button } from '../ui';
import { FantasyPanel } from '../FantasyPanel';
import { spacing, typography, useThemedStyles } from '../theme';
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
};

const GRID_COLUMNS = 3;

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
}: Props) {
  const [confirmSellId, setConfirmSellId] = useState<string | null>(null);
  const styles = useThemedStyles((colors) => ({
    hint: { ...typography.caption, color: colors.muted, marginBottom: spacing.sm },
    cell: {
      flex: 1,
      margin: spacing.xs,
      padding: spacing.sm,
      borderWidth: 1,
      borderColor: colors.lineBright,
      borderRadius: 10,
      backgroundColor: colors.card,
      alignItems: 'center',
      minHeight: 168,
    },
    cellFav: { borderColor: colors.gold },
    name: { ...typography.caption, color: colors.ink, fontWeight: '700', marginTop: 4, textAlign: 'center' },
    meta: { ...typography.caption, color: colors.muted, fontSize: 10, textAlign: 'center', marginTop: 2 },
    actions: { marginTop: spacing.xs, gap: 4, width: '100%' },
  }));

  const visibleForged = pendingSlot
    ? forged.filter((row) => FORGE_EQUIPMENT_BY_ID[row.catalogId]?.slot === pendingSlot)
    : forged;

  if (forged.length === 0) {
    return (
      <FantasyPanel>
        <Body muted>Aucune pièce forgée. Visite la forge au Royaume pour en créer.</Body>
      </FantasyPanel>
    );
  }

  if (pendingSlot && visibleForged.length === 0) {
    return (
      <FantasyPanel>
        <Body muted>
          Aucune pièce forgée pour {EQUIP_SLOT_LABELS[pendingSlot]}. Forge au Royaume ou retire le filtre depuis
          Personnage.
        </Body>
      </FantasyPanel>
    );
  }

  return (
    <View style={{ flex: 1 }}>
      <Text style={styles.hint}>
        {pendingSlot
          ? `Choisis une pièce pour l’emplacement ${EQUIP_SLOT_LABELS[pendingSlot]}.`
          : 'Grille d’équipement — favoris, protection et revente avec cycle d’acquisition.'}
      </Text>
      <FlatList
        data={visibleForged}
        keyExtractor={(item) => item.catalogId}
        numColumns={GRID_COLUMNS}
        scrollEnabled={false}
        columnWrapperStyle={{ justifyContent: 'flex-start' }}
        renderItem={({ item }) => {
          const def = FORGE_EQUIPMENT_BY_ID[item.catalogId];
          if (!def) return null;
          const equipped = equipment.some((e) => e.itemId === item.catalogId);
          const st = effectiveForgeStats(def, item.upgradeLevel);
          const resale = resaleByCatalog[item.catalogId] ?? forgeResaleGold(def, item.upgradeLevel);
          const slotOk = !pendingSlot || def.slot === pendingSlot;
          return (
            <View style={[styles.cell, item.isFavorite && styles.cellFav, { width: '31%' }]}>
              <EquipmentItemArt catalogId={item.catalogId} size={48} highlight={item.isFavorite} />
              <Text style={styles.name} numberOfLines={2}>
                {def.name} (+{item.upgradeLevel})
              </Text>
              <Text style={styles.meta}>
                {EQUIP_SLOT_LABELS[def.slot]} ·{' '}
                {[
                  st.attack ? `+${st.attack} att` : null,
                  st.hp ? `+${st.hp} PV` : null,
                  st.defense ? `+${st.defense} déf` : null,
                ]
                  .filter(Boolean)
                  .join(' · ') || '—'}
              </Text>
              <View style={styles.actions}>
                <Button
                  label={equipped ? 'Équipé' : slotOk ? 'Équiper' : 'Mauvais slot'}
                  variant={equipped ? 'secondary' : 'primary'}
                  compact
                  disabled={busy || equipped || !slotOk}
                  onPress={() => onEquip(item.catalogId)}
                />
                <Button
                  label={item.isFavorite ? '★ Favori' : '☆ Favori'}
                  variant="ghost"
                  compact
                  disabled={busy}
                  onPress={() => onToggleFavorite(item.catalogId)}
                />
                <Button
                  label={item.isProtected ? 'Protégé' : 'Protéger'}
                  variant="ghost"
                  compact
                  disabled={busy}
                  onPress={() => onToggleProtected(item.catalogId)}
                />
                {resale > 0 ? (
                  confirmSellId === item.catalogId ? (
                    <View style={{ gap: 4 }}>
                      <Body>Confirmer revente · +{resale} or (50 %) ?</Body>
                      <Button
                        label="Vendre"
                        variant="secondary"
                        compact
                        disabled={busy}
                        onPress={() => {
                          onSell(item.catalogId, {
                            expectedUpgradeLevel: item.upgradeLevel,
                            expectedAcquisitionCycleId: item.acquisitionCycleId,
                            expectedResaleGold: resale,
                          });
                          setConfirmSellId(null);
                        }}
                      />
                      <Button
                        label="Annuler"
                        variant="ghost"
                        compact
                        onPress={() => setConfirmSellId(null)}
                      />
                    </View>
                  ) : (
                    <Button
                      label={`Vendre (+${resale})`}
                      variant="ghost"
                      compact
                      disabled={busy || item.isProtected || equipped}
                      onPress={() => setConfirmSellId(item.catalogId)}
                    />
                  )
                ) : null}
              </View>
            </View>
          );
        }}
      />
    </View>
  );
}