import { Text, View } from 'react-native';
import { Body, Button } from '../ui';
import { FantasyPanel } from '../FantasyPanel';
import { ProgressBar } from '../ProgressBar';
import { HeroPaperDoll } from './HeroPaperDoll';
import { spacing, typography, useThemedStyles } from '../theme';
import { CLASSES } from '../../data/content/classes';
import { XP_PER_LEVEL } from '../../domain/rules/xp';
import type { ClassId } from '../../domain/models/types';
import type { ForgedEquipmentRow } from '../../data/db/repositories/forgeEquipmentRepo';
import {
  formatStatLine,
  mergeSlotView,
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
    statBlock: { marginTop: spacing.sm },
    statTitle: { ...typography.label, color: colors.gold },
    statLine: { ...typography.caption, color: colors.ink, marginTop: 4, fontSize: 14 },
    resources: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginTop: spacing.md },
    resCard: { flex: 1, minWidth: 120 },
    panelTitle: { ...typography.title, color: colors.ink },
    panelMuted: { ...typography.caption, color: colors.muted, marginBottom: spacing.xs },
    goldAccent: { ...typography.caption, color: colors.gold, marginTop: spacing.xs },
    sectionLabel: { ...typography.label, color: colors.gold, marginTop: spacing.md, marginBottom: spacing.xs },
    resGoldLabel: { ...typography.label, color: colors.gold },
    resGoldValue: { ...typography.hero, color: colors.goldBright, fontSize: 22 },
    resShardLabel: { ...typography.label, color: colors.success },
    resShardValue: { ...typography.hero, color: colors.success, fontSize: 22 },
  }));

  const classDef = CLASSES.find((c) => c.id === classId);
  const doll = mergeSlotView(slots, forged);

  return (
    <View>
      <FantasyPanel accent>
        <Text style={styles.panelTitle}>{pseudo}</Text>
        <Text style={styles.panelMuted}>
          {classDef?.name ?? classId} · Niveau {level}
        </Text>
        <ProgressBar
          progress={inLevelXp / XP_PER_LEVEL}
          label={`${Math.round(inLevelXp)} / ${XP_PER_LEVEL} XP`}
          height={10}
        />
        {classDef ? (
          <Text style={styles.goldAccent} numberOfLines={2}>
            {classDef.theme}
          </Text>
        ) : null}
      </FantasyPanel>

      {heroStats ? (
        <FantasyPanel style={styles.statBlock}>
          <Text style={styles.statTitle}>Stats de combat (équipement actuel)</Text>
          <Text style={styles.statLine}>{formatStatLine(heroStats)}</Text>
          <Body muted>Figées au début d’un combat — améliore-toi entre les affrontes.</Body>
        </FantasyPanel>
      ) : null}

      <Text style={styles.sectionLabel}>Équipement</Text>
      <FantasyPanel>
        <HeroPaperDoll
          classId={classId}
          doll={doll}
          busy={busy}
          onEquipSlot={onEquipSlot}
          onUnequip={onUnequip}
        />
        <View style={{ marginTop: spacing.sm }}>
          <Body muted>Touche un emplacement vide puis choisis une pièce dans l&apos;onglet Inventaire.</Body>
        </View>
        <Button label="Ouvrir l'inventaire forge" variant="secondary" compact onPress={() => onSelectTab('inventaire')} />
      </FantasyPanel>

      <View style={styles.resources}>
        <FantasyPanel style={styles.resCard}>
          <Text style={styles.resGoldLabel}>Or</Text>
          <Text style={styles.resGoldValue}>{goldBalance}</Text>
        </FantasyPanel>
        <FantasyPanel style={styles.resCard}>
          <Text style={styles.resShardLabel}>Éclats</Text>
          <Text style={styles.resShardValue}>{shards}</Text>
        </FantasyPanel>
      </View>

      <TrophyRoomPanel inv={inv} />
    </View>
  );
}