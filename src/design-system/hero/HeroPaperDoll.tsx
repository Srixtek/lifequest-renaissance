import { Pressable, Text, View } from 'react-native';
import { Button } from '../ui';
import { HeroPortraitArt } from '../art/HeroPortraitArt';
import { EquipmentItemArt } from '../art/equipment/EquipmentItemArt';
import { spacing, typography, useThemedStyles } from '../theme';
import { FORGE_EQUIPMENT_BY_ID, type ForgeEquipSlot } from '../../data/content/forgeEquipmentCatalog';
import type { ClassId } from '../../domain/models/types';
import { slotLabel, type mergeSlotView } from './heroScreenModel';

type DollView = ReturnType<typeof mergeSlotView>;

type Props = {
  classId: ClassId;
  doll: DollView;
  busy: boolean;
  onEquipSlot: (slot: string) => void;
  onUnequip: (slot: string) => void;
};

export function HeroPaperDoll({ classId, doll, busy, onEquipSlot, onUnequip }: Props) {
  const styles = useThemedStyles((colors) => ({
    frame: {
      alignItems: 'center',
      paddingVertical: spacing.sm,
    },
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: spacing.md,
    },
    centerCol: { alignItems: 'center', gap: spacing.xs },
    slotBtn: {
      alignItems: 'center',
      padding: spacing.xs,
      minWidth: 72,
    },
    slotRing: {
      borderWidth: 1,
      borderColor: colors.copperDim,
      borderRadius: 10,
      padding: 4,
      backgroundColor: 'rgba(7,15,14,0.35)',
    },
    slotLabel: { ...typography.caption, color: colors.copper, fontWeight: '700', marginTop: 2 },
    slotEmpty: { ...typography.caption, color: colors.muted, fontSize: 10, textAlign: 'center' },
    silhouette: {
      position: 'absolute',
      width: 88,
      height: 120,
      borderRadius: 44,
      borderWidth: 1,
      borderColor: `${colors.emerald}33`,
      top: 28,
    },
  }));

  const renderSlot = (slot: ForgeEquipSlot, compact?: boolean) => {
    const view = doll[slot];
    const def = view.itemId ? FORGE_EQUIPMENT_BY_ID[view.itemId] : null;
    const size = compact ? 44 : 48;
    return (
      <Pressable
        key={slot}
        accessibilityRole="button"
        accessibilityLabel={`Emplacement ${slotLabel(slot)}`}
        style={styles.slotBtn}
        onPress={() => onEquipSlot(slot)}
      >
        <View style={styles.slotRing}>
          {view.itemId ? (
            <EquipmentItemArt catalogId={view.itemId} size={size} highlight />
          ) : (
            <View style={{ width: size, height: size, borderRadius: 8, borderStyle: 'dashed', borderWidth: 1, borderColor: '#6B5E4A55' }} />
          )}
        </View>
        <Text style={styles.slotLabel}>{slotLabel(slot)}</Text>
        {def ? (
          <Text style={styles.slotEmpty} numberOfLines={1}>
            {def.name}
          </Text>
        ) : (
          <Text style={styles.slotEmpty}>Vide</Text>
        )}
        {view.itemId ? (
          <Button label="Retirer" variant="ghost" compact disabled={busy} onPress={() => onUnequip(slot)} />
        ) : null}
      </Pressable>
    );
  };

  return (
    <View style={styles.frame}>
      <View style={styles.silhouette} pointerEvents="none" />
      {renderSlot('head')}
      <View style={styles.row}>
        {renderSlot('hand', true)}
        <View style={styles.centerCol}>
          <HeroPortraitArt classId={classId} size={108} />
          {renderSlot('body', true)}
        </View>
        {renderSlot('trinket', true)}
      </View>
      {renderSlot('feet')}
    </View>
  );
}