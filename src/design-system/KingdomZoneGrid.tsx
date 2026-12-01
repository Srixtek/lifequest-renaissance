import { Pressable, Text, View } from 'react-native';
import { spacing, typography, useThemedStyles } from './theme';
import type { KingdomZone } from './KingdomScene';
import { ProgressBar } from './ProgressBar';

const ZONES: { id: KingdomZone; label: string; hint: string; icon: string }[] = [
  { id: 'bastion', label: 'Bastion', hint: 'Cœur du royaume', icon: '🏰' },
  { id: 'forge', label: 'Forge', hint: 'Équipement et potions', icon: '⚒' },
  { id: 'remparts', label: 'Remparts', hint: 'Défense passive', icon: '🛡' },
  { id: 'training', label: 'Entraînement', hint: 'Combat sans or', icon: '⚔' },
];

type Props = {
  rempartsLevel: number;
  trainingLevel: number;
  campaignZone?: string;
  campaignCleared?: number;
  campaignTotal?: number;
  onZone: (zone: KingdomZone) => void;
  onCampaign: () => void;
};

export function KingdomZoneGrid({
  rempartsLevel,
  trainingLevel,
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
      minHeight: 88,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: colors.lineBright,
      backgroundColor: colors.bgElevated,
      padding: spacing.sm,
      justifyContent: 'center',
    },
    icon: { fontSize: 26, marginBottom: 4 },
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
    campaignTitle: { ...typography.subtitle, color: colors.gold, fontWeight: '700' },
    campaignMeta: { ...typography.caption, color: colors.muted, marginTop: 2 },
  }));

  const levelFor = (id: KingdomZone) => {
    if (id === 'remparts') return rempartsLevel;
    if (id === 'training') return trainingLevel;
    return null;
  };

  const campaignProgress = campaignTotal > 0 ? Math.min(1, campaignCleared / campaignTotal) : 0;

  return (
    <View accessibilityRole="menu">
      <Pressable
        style={({ pressed }) => [styles.campaign, pressed && { opacity: 0.9 }]}
        onPress={onCampaign}
        accessibilityRole="button"
        accessibilityLabel="Campagne Forêt d'Eloria"
      >
        <Text style={styles.campaignTitle}>Campagne — Forêt d&apos;Eloria</Text>
        <Text style={styles.campaignMeta}>
          {campaignZone ?? 'Royaume'} · étape {campaignCleared}/{campaignTotal}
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
            <Text style={styles.icon}>{z.icon}</Text>
            <Text style={styles.label}>{z.label}</Text>
            <Text style={styles.hint}>{z.hint}</Text>
            {levelFor(z.id) != null ? <Text style={styles.level}>Niv. {levelFor(z.id)}</Text> : null}
          </Pressable>
        ))}
      </View>
    </View>
  );
}