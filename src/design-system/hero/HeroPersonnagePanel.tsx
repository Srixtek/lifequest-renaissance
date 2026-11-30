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
  }));

  const classDef = CLASSES.find((c) => c.id === classId);
  const doll = mergeSlotView(slots, forged);

  return (
    <View>
      <FantasyPanel accent>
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