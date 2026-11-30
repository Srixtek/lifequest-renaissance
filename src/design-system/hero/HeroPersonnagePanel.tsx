import { Text, View } from 'react-native';
import { Body, Button } from '../ui';
import { FantasyPanel } from '../FantasyPanel';
import { ProgressBar } from '../ProgressBar';
import { HeroPaperDoll } from './HeroPaperDoll';
import { CompactScreenHeader } from '../ux/CompactScreenHeader';
import { ResourceBar } from '../ux/ResourceBar';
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
  onUnequip: (slot: string) => Promise<boolean>;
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
    goldAccent: { ...typography.caption, color: colors.gold, marginTop: spacing.xs },
    sectionLabel: { ...typography.label, color: colors.gold, marginTop: spacing.md, marginBottom: spacing.xs },
  }));

  const classDef = CLASSES.find((c) => c.id === classId);
  const doll = mergeSlotView(slots, forged);

  return (
    <View>
      <CompactScreenHeader
        kicker="Héros"
        title={pseudo}
        subtitle={`${classDef?.name ?? classId} · Niveau ${level}`}
      />
      <ResourceBar
        items={[
          { id: 'gold', label: 'Or', value: goldBalance, accent: 'gold' },
          { id: 'shards', label: 'Éclats', value: shards, accent: 'shard' },
          { id: 'xp', label: 'XP niveau', value: `${Math.round(inLevelXp)}/${XP_PER_LEVEL}`, accent: 'neutral' },
        ]}
      />
      <FantasyPanel accent>
        <ProgressBar
          progress={inLevelXp / XP_PER_LEVEL}
          label={`${Math.round(inLevelXp)} / ${XP_PER_LEVEL} XP`}
          height={8}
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
          <Body muted>
            Touche un emplacement vide pour filtrer l&apos;inventaire. Appui long sur un emplacement équipé pour le vider.
          </Body>
        </View>
        <Button label="Ouvrir l'inventaire forge" variant="secondary" compact onPress={() => onSelectTab('inventaire')} />
      </FantasyPanel>

      <TrophyRoomPanel inv={inv} />
    </View>
  );
}