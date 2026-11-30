import { Text, View, Pressable } from 'react-native';
import { Body, Button } from '../ui';
import { FantasyPanel } from '../FantasyPanel';
import { ProgressBar } from '../ProgressBar';
import { HeroPortraitArt } from '../art/HeroPortraitArt';
import { EquipmentItemArt } from '../art/equipment/EquipmentItemArt';
import { spacing, typography, useThemedStyles } from '../theme';
import { CLASSES } from '../../data/content/classes';
import { FORGE_EQUIPMENT_BY_ID } from '../../data/content/forgeEquipmentCatalog';
import { XP_PER_LEVEL } from '../../domain/rules/xp';
import type { ClassId } from '../../domain/models/types';
import type { ForgedEquipmentRow } from '../../data/db/repositories/forgeEquipmentRepo';
import {
  formatStatLine,
  mergeSlotView,
  PAPER_DOLL_SLOTS,
  slotLabel,
  type HeroTab,
} from './heroScreenModel';
import type { EquipmentSlot } from '../../domain/models/types';
import { TrophyRoomPanel } from './TrophyRoomPanel';
import type { InventoryItem } from '../../domain/models/types';
import type { CombatDerivedStats } from '../../domain/combat/combatEngine';

type Props = {
  classId: ClassId;
  pseudo: string;
  level: number;
  inLevelXp: number;
  goldBalance: number;
  shards: number;
  slots: EquipmentSlot[];
  forged: ForgedEquipmentRow[];
  heroStats: CombatDerivedStats | null;
  inv: InventoryItem[];
  busy: boolean;
  onEquipSlot: (slot: string) => void;
  onUnequip: (slot: string) => void;
  onSelectTab: (tab: HeroTab) => void;
};

export function HeroPersonnagePanel(props: Props) {
  const {
    classId,
    pseudo,
    level,
    inLevelXp,
    goldBalance,
    shards,
    slots,
    forged,
    heroStats,
    inv,
    busy,
    onEquipSlot,
    onUnequip,
    onSelectTab,
  } = props;

  const styles = useThemedStyles((colors) => ({
    dollWrap: { alignItems: 'center', marginTop: spacing.sm },
    dollGrid: { width: '100%', maxWidth: 320, gap: spacing.xs },
    slotRow: { flexDirection: 'row', justifyContent: 'center', gap: spacing.sm, alignItems: 'center' },
    slotBtn: {
      alignItems: 'center',
      padding: spacing.xs,
      minWidth: 76,
    },
    slotLabel: { ...typography.caption, color: colors.copper, fontWeight: '700', marginTop: 2 },
    slotEmpty: { ...typography.caption, color: colors.muted, fontSize: 10 },
    statBlock: { marginTop: spacing.sm },
    statTitle: { ...typography.label, color: colors.gold },
    statLine: { ...typography.caption, color: colors.ink, marginTop: 4, fontSize: 14 },
    resources: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginTop: spacing.md },
    resCard: { flex: 1, minWidth: 120 },
  }));

  const classDef = CLASSES.find((c) => c.id === classId);
  const doll = mergeSlotView(slots, forged);

  const renderSlot = (slot: (typeof PAPER_DOLL_SLOTS)[number]) => {
    const view = doll[slot];
    const def = view.itemId ? FORGE_EQUIPMENT_BY_ID[view.itemId] : null;
    return (
      <Pressable
        key={slot}
        accessibilityRole="button"
        accessibilityLabel={`Emplacement ${slotLabel(slot)}`}
        style={styles.slotBtn}
        onPress={() => onEquipSlot(slot)}
      >
        {view.itemId ? (
          <EquipmentItemArt catalogId={view.itemId} size={52} highlight />
        ) : (
          <View style={{ width: 52, height: 52, borderRadius: 8, borderWidth: 1, borderColor: '#6B5E4A40', opacity: 0.6 }} />
        )}
        <Text style={styles.slotLabel}>{slotLabel(slot)}</Text>
        {def ? (
          <Text style={styles.slotEmpty} numberOfLines={1}>
            {def.name}
          </Text>
        ) : (
          <Text style={styles.slotEmpty}>Vide</Text>
        )}
        {view.itemId ? (
          <Button
            label="Retirer"
            variant="ghost"
            compact
            disabled={busy}
            onPress={() => onUnequip(slot)}
          />
        ) : null}
      </Pressable>
    );
  };

  return (
    <View>
      <FantasyPanel accent>
        <View style={{ flexDirection: 'row', gap: spacing.md, alignItems: 'flex-start' }}>
          <HeroPortraitArt classId={classId} size={96} />
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text style={{ ...typography.title, color: '#E8DFD0' }}>{pseudo}</Text>
            <Text style={{ ...typography.caption, color: '#9A8F7E', marginBottom: spacing.xs }}>
              {classDef?.name ?? classId} · Niveau {level}
            </Text>
            <ProgressBar
              progress={inLevelXp / XP_PER_LEVEL}
              label={`${Math.round(inLevelXp)} / ${XP_PER_LEVEL} XP`}
              height={10}
            />
            {classDef ? (
              <Text style={{ ...typography.caption, color: '#C9A84C', marginTop: spacing.xs }} numberOfLines={2}>
                {classDef.theme}
              </Text>
            ) : null}
          </View>
        </View>
      </FantasyPanel>

      {heroStats ? (
        <FantasyPanel style={styles.statBlock}>
          <Text style={styles.statTitle}>Stats de combat (équipement actuel)</Text>
          <Text style={styles.statLine}>{formatStatLine(heroStats)}</Text>
          <Body muted>Figées au début d’un combat — améliore-toi entre les affrontes.</Body>
        </FantasyPanel>
      ) : null}

      <Text style={{ ...typography.label, color: '#C9A84C', marginTop: spacing.md, marginBottom: spacing.xs }}>
        Équipement
      </Text>
      <FantasyPanel>
        <View style={styles.dollWrap}>
          <View style={styles.dollGrid}>
            <View style={styles.slotRow}>{renderSlot('head')}</View>
            <View style={styles.slotRow}>
              {renderSlot('hand')}
              {renderSlot('body')}
              {renderSlot('trinket')}
            </View>
            <View style={styles.slotRow}>{renderSlot('feet')}</View>
          </View>
        </View>
        <View style={{ marginTop: spacing.sm }}>
          <Body muted>Touche un emplacement vide puis choisis une pièce dans l&apos;onglet Inventaire.</Body>
        </View>
        <Button label="Ouvrir l'inventaire forge" variant="secondary" compact onPress={() => onSelectTab('inventaire')} />
      </FantasyPanel>

      <View style={styles.resources}>
        <FantasyPanel style={styles.resCard}>
          <Text style={{ ...typography.label, color: '#C9A84C' }}>Or</Text>
          <Text style={{ ...typography.hero, color: '#F0D78C', fontSize: 22 }}>{goldBalance}</Text>
        </FantasyPanel>
        <FantasyPanel style={styles.resCard}>
          <Text style={{ ...typography.label, color: '#6BBF8A' }}>Éclats</Text>
          <Text style={{ ...typography.hero, color: '#6BBF8A', fontSize: 22 }}>{shards}</Text>
        </FantasyPanel>
      </View>

      <TrophyRoomPanel inv={inv} />
    </View>
  );
}