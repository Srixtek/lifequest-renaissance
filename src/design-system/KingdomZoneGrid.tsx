import { Pressable, Text, View } from 'react-native';
import { spacing, typography, useThemedStyles } from './theme';
import type { KingdomZone } from './KingdomScene';
import { ProgressBar } from './ProgressBar';
import { GameIcon } from './GameIcon';
import type { EloriaIconId } from './gameIconRegistry';
import { KINGDOM_BUILDINGS } from '../data/content/kingdomBuildings';
import { previewForgeDamageBonus } from '../domain/combat/combatEngine';

const ZONES: { id: KingdomZone; label: string; hint: string; icon: EloriaIconId }[] = [
  { id: 'bastion', label: 'Bastion', hint: 'Cœur du royaume', icon: 'zone_bastion' },
  { id: 'forge', label: 'Forge', hint: 'Équipement et potions', icon: 'zone_forge' },
  { id: 'remparts', label: 'Remparts', hint: 'Défense passive', icon: 'zone_remparts' },
  { id: 'training', label: 'Entraînement', hint: 'Combat sans or', icon: 'zone_training' },
];

type Props = {
  rempartsLevel: number;
  trainingLevel: number;
  bastionLevel?: number;
  forgeBuildingLevel?: number;
  campaignZone?: string;
  /** Étapes réellement terminées (cleared), pas seulement le curseur de déverrouillage. */
  campaignCleared?: number;
  campaignTotal?: number;
  onZone: (zone: KingdomZone) => void;
  onCampaign: () => void;
};

export function KingdomZoneGrid({
  rempartsLevel,
  trainingLevel,
  bastionLevel = 0,
  forgeBuildingLevel = 0,
  campaignZone,
  campaignCleared = 0,
  campaignTotal = 1,
  onZone,
  onCampaign,
}: Props) {
  const styles = useThemedStyles((colors) => ({
    grid: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: spacing.sm,
      marginBottom: spacing.sm,
    },
    cell: {
      width: '48%',
      minHeight: 96,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: colors.lineBright,
      backgroundColor: colors.bgElevated,
      padding: spacing.sm,
      justifyContent: 'center',
    },
    iconWrap: { marginBottom: 6 },
    label: { ...typography.subtitle, color: colors.ink, fontWeight: '700' },
    hint: { ...typography.caption, color: colors.muted, marginTop: 2 },
    level: { ...typography.caption, color: colors.gold, marginTop: 2, fontWeight: '700' },
    campaign: {
      marginTop: spacing.sm,
      marginBottom: spacing.md,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: colors.goldDim,
      backgroundColor: colors.cardHighlight,
      padding: spacing.sm,
    },
    campaignRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
    campaignTitle: { ...typography.subtitle, color: colors.gold, fontWeight: '700', flex: 1 },
    campaignMeta: { ...typography.caption, color: colors.muted, marginTop: 2 },
  }));

  const levelFor = (id: KingdomZone) => {
    if (id === 'remparts') return rempartsLevel;
    if (id === 'training') return trainingLevel;
    if (id === 'bastion') return bastionLevel;
    if (id === 'forge') return forgeBuildingLevel;
    return null;
  };

  const bonusFor = (id: KingdomZone): string | null => {
    const lv = levelFor(id);
    if (lv == null) return null;
    if (id === 'forge') return `+${previewForgeDamageBonus(lv)} dégâts (niv. ${lv})`;
    if (id === 'bastion' || id === 'remparts' || id === 'training') {
      return KINGDOM_BUILDINGS[id].effectSummary(lv);
    }
    return null;
  };

  const campaignProgress = campaignTotal > 0 ? Math.min(1, campaignCleared / campaignTotal) : 0;

  return (
    <View accessibilityRole="menu">
      <Pressable
        style={({ pressed }) => [styles.campaign, pressed && { opacity: 0.9 }]}
        onPress={onCampaign}
        accessibilityRole="button"
        accessibilityLabel={`Campagne — ${campaignZone?.trim() ? campaignZone : "Forêt d'Eloria"}`}
      >
        <View style={styles.campaignRow}>
          <GameIcon id="zone_campaign" size={44} accessibilityLabel="" />
          <Text style={styles.campaignTitle}>
            Campagne — {campaignZone?.trim() ? campaignZone : "Forêt d'Eloria"}
          </Text>
        </View>
        <Text style={styles.campaignMeta}>
          {campaignZone ?? 'Royaume'} · {campaignCleared} étape{campaignCleared !== 1 ? 's' : ''}{' '}
          terminée{campaignCleared !== 1 ? 's' : ''} / {campaignTotal}
        </Text>
        <ProgressBar progress={campaignProgress} label="Progression campagne" />
      </Pressable>
      <View style={styles.grid}>
        {ZONES.map((z) => (
          <Pressable
            key={z.id}
            style={({ pressed }) => [styles.cell, pressed && { opacity: 0.85 }]}
            onPress={() => onZone(z.id)}
            accessibilityRole="button"
            accessibilityLabel={`${z.label} — ${z.hint}`}
          >
            <View style={styles.iconWrap}>
              <GameIcon id={z.icon} size={48} accessibilityLabel="" />
            </View>
            <Text style={styles.label}>{z.label}</Text>
            <Text style={styles.hint}>{z.hint}</Text>
            {bonusFor(z.id) ? <Text style={styles.level}>{bonusFor(z.id)}</Text> : null}
          </Pressable>
        ))}
      </View>
    </View>
  );
}