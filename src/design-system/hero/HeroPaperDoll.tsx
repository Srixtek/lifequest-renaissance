import { useState, useMemo } from 'react';
import { Pressable, Text, View } from 'react-native';
import { HeroPortraitArt } from '../art/HeroPortraitArt';
import { GameIcon } from '../GameIcon';
import type { EloriaIconId } from '../gameIconRegistry';
import { EquipmentItemArt } from '../art/equipment/EquipmentItemArt';
import { spacing, typography, useThemedStyles } from '../theme';
import { FORGE_EQUIPMENT_BY_ID, type ForgeEquipSlot } from '../../data/content/forgeEquipmentCatalog';
import type { ClassId } from '../../domain/models/types';
import { paperDollSlotLabel, slotLabel, type mergeSlotView } from './heroScreenModel';
import { DetailSheet } from '../ux/DetailSheet';
import { Body, Button } from '../ui';

type DollView = ReturnType<typeof mergeSlotView>;

type Props = {
  classId: ClassId;
  doll: DollView;
  busy: boolean;
  onEquipSlot: (slot: string) => void;
  onUnequip: (slot: string) => Promise<boolean>;
};

export function HeroPaperDoll({ classId, doll, busy, onEquipSlot, onUnequip }: Props) {
  const [sheetSlot, setSheetSlot] = useState<ForgeEquipSlot | null>(null);
  const [layoutW, setLayoutW] = useState(320);
  const portraitSize = useMemo(() => Math.min(170, Math.max(130, Math.round(layoutW * 0.44))), [layoutW]);
  const slotSize = useMemo(() => Math.min(52, Math.round(layoutW * 0.14)), [layoutW]);
  const styles = useThemedStyles((colors) => ({
    frame: {
      alignItems: 'center',
      paddingVertical: spacing.xs,
    },
    bodyRow: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      justifyContent: 'center',
      gap: spacing.sm,
      width: '100%',
    },
    sideCol: { flex: 1, alignItems: 'center', gap: spacing.sm, minWidth: 72, maxWidth: 96 },
    centerCol: { flex: 1.35, alignItems: 'center', gap: spacing.xs, minWidth: 120 },
    feetRow: { alignItems: 'center', marginTop: spacing.sm, paddingBottom: spacing.xs },
    slotBtn: {
      alignItems: 'center',
      padding: spacing.xs,
      minWidth: 68,
    },
    slotRing: {
      borderWidth: 1,
      borderColor: colors.copperDim,
      borderRadius: 10,
      padding: 4,
      backgroundColor: colors.card,
    },
    slotLabel: { ...typography.caption, color: colors.copper, fontWeight: '700', marginTop: 2, fontSize: 10 },
    slotEmpty: { ...typography.caption, color: colors.muted, fontSize: 9, textAlign: 'center' },
    silhouette: {
      position: 'absolute',
      width: 84,
      height: 118,
      borderRadius: 42,
      borderWidth: 1,
      borderColor: `${colors.emerald}33`,
      top: 28,
    },
  }));

  const onSlotPress = (slot: ForgeEquipSlot) => {
    const view = doll[slot];
    if (view.itemId) setSheetSlot(slot);
    else onEquipSlot(slot);
  };

  const emptyIcon: Record<ForgeEquipSlot, EloriaIconId> = {
    head: 'filter_head',
    hand: 'filter_hand',
    body: 'filter_body',
    trinket: 'filter_trinket',
    feet: 'filter_feet',
  };

  const renderSlot = (slot: ForgeEquipSlot) => {
    const view = doll[slot];
    const def = view.itemId ? FORGE_EQUIPMENT_BY_ID[view.itemId] : null;
    const size = slotSize;
    return (
      <Pressable
        key={slot}
        accessibilityRole="button"
        accessibilityLabel={`Emplacement ${slotLabel(slot)}`}
        style={styles.slotBtn}
        onPress={() => onSlotPress(slot)}
      >
        <View style={styles.slotRing}>
          {view.itemId ? (
            <EquipmentItemArt catalogId={view.itemId} size={size} highlight />
          ) : (
            <View
              style={{
                width: size,
                height: size,
                borderRadius: 8,
                borderStyle: 'dashed',
                borderWidth: 1,
                borderColor: '#6B5E4A55',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <GameIcon id={emptyIcon[slot]} size={Math.round(size * 0.55)} accessibilityLabel="" />
            </View>
          )}
        </View>
        <Text style={styles.slotLabel} numberOfLines={1}>
          {paperDollSlotLabel(slot)}
        </Text>
        {def ? (
          <Text style={styles.slotEmpty} numberOfLines={1} ellipsizeMode="tail">
            {def.name}
          </Text>
        ) : (
          <Text style={styles.slotEmpty}>Vide</Text>
        )}
      </Pressable>
    );
  };

  const sheetView = sheetSlot ? doll[sheetSlot] : null;
  const sheetDef = sheetView?.itemId ? FORGE_EQUIPMENT_BY_ID[sheetView.itemId] : null;

  return (
    <View
      style={styles.frame}
      onLayout={({ nativeEvent }) => {
        const w = Math.round(nativeEvent.layout.width);
        if (w > 0 && w !== layoutW) setLayoutW(w);
      }}
    >
      <View style={styles.silhouette} pointerEvents="none" />
      <View style={styles.bodyRow}>
        <View style={styles.sideCol}>
          {renderSlot('head')}
          {renderSlot('hand')}
        </View>
        <View style={styles.centerCol}>
          <HeroPortraitArt classId={classId} size={portraitSize} />
        </View>
        <View style={styles.sideCol}>
          {renderSlot('trinket')}
          {renderSlot('body')}
        </View>
      </View>
      <View style={styles.feetRow}>{renderSlot('feet')}</View>

      {sheetSlot && sheetView?.itemId && sheetDef ? (
        <DetailSheet
          visible
          title={sheetDef.name}
          subtitle={slotLabel(sheetSlot)}
          onClose={() => setSheetSlot(null)}
          actions={[
            {
              label: 'Changer',
              variant: 'secondary',
              disabled: busy,
              onPress: () => {
                setSheetSlot(null);
                onEquipSlot(sheetSlot);
              },
            },
            {
              label: 'Retirer',
              variant: 'ghost',
              disabled: busy,
              onPress: () => {
                void onUnequip(sheetSlot).then((ok) => {
                  if (ok) setSheetSlot(null);
                });
              },
            },
          ]}
        >
          <Body muted>{sheetDef.name} équipé sur {slotLabel(sheetSlot).toLowerCase()}.</Body>
          <Button label="Fermer" variant="ghost" compact onPress={() => setSheetSlot(null)} />
        </DetailSheet>
      ) : null}
    </View>
  );
}