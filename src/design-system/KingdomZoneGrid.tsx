import { Pressable, Text, View } from 'react-native';
import { spacing, typography, useThemedStyles } from './theme';
import type { KingdomZone } from './KingdomScene';
import { Button, SecondaryLink } from './ui';

const ZONES: { id: KingdomZone; label: string; hint: string }[] = [
  { id: 'bastion', label: 'Bastion', hint: 'Cœur du royaume' },
  { id: 'forge', label: 'Forge', hint: 'Équipement et potions' },
  { id: 'remparts', label: 'Remparts', hint: 'Défense passive' },
  { id: 'training', label: 'Entraînement', hint: 'Combat sans or' },
];

type Props = {
  rempartsLevel: number;
  trainingLevel: number;
  onZone: (zone: KingdomZone) => void;
  onCampaign: () => void;
};

export function KingdomZoneGrid({ rempartsLevel, trainingLevel, onZone, onCampaign }: Props) {
  const styles = useThemedStyles((colors) => ({
    grid: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: spacing.sm,
      marginBottom: spacing.sm,
    },
    cell: {
      width: '48%',
      minHeight: 72,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: colors.lineBright,
      backgroundColor: colors.bgElevated,
      padding: spacing.sm,
      justifyContent: 'center',
    },
    label: { ...typography.subtitle, color: colors.ink, fontWeight: '700' },
    hint: { ...typography.caption, color: colors.muted, marginTop: 2 },
    level: { ...typography.caption, color: colors.gold, marginTop: 2, fontWeight: '700' },
    campaign: { marginTop: spacing.xs, marginBottom: spacing.md },
  }));

  const levelFor = (id: KingdomZone) => {
    if (id === 'remparts') return rempartsLevel;
    if (id === 'training') return trainingLevel;
    return null;
  };

  return (
    <View accessibilityRole="menu">
      <View style={styles.grid}>
        {ZONES.map((z) => (
          <Pressable
            key={z.id}
            style={({ pressed }) => [styles.cell, pressed && { opacity: 0.85 }]}
            onPress={() => onZone(z.id)}
            accessibilityRole="button"
            accessibilityLabel={`${z.label} — ${z.hint}`}
          >
            <Text style={styles.label}>{z.label}</Text>
            <Text style={styles.hint}>{z.hint}</Text>
            {levelFor(z.id) != null ? <Text style={styles.level}>Niv. {levelFor(z.id)}</Text> : null}
          </Pressable>
        ))}
      </View>
      <View style={styles.campaign}>
        <Button label="Forêt d'Eloria — Campagne" variant="secondary" onPress={onCampaign} />
        <SecondaryLink label="Combat d'arène (entraînement avancé)" onPress={() => onZone('combat')} />
      </View>
    </View>
  );
}