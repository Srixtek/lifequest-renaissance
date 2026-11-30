import { Pressable, Text, View } from 'react-native';
import { spacing, typography, useThemedStyles } from './theme';
import type { KingdomZone } from './KingdomScene';

const ZONES: { id: KingdomZone; label: string; hint: string }[] = [
  { id: 'bastion', label: 'Bastion', hint: 'Bâtiments permanents' },
  { id: 'forge', label: 'Forge', hint: 'Équipement et potions' },
  { id: 'combat', label: 'Arène', hint: 'Combat d\'entraînement' },
  { id: 'forest', label: 'Campagne', hint: 'Forêt d\'Eloria' },
];

type Props = {
  trainingUnlocked: boolean;
  onZone: (zone: KingdomZone) => void;
};

export function KingdomZoneGrid({ trainingUnlocked, onZone }: Props) {
  const styles = useThemedStyles((colors) => ({
    grid: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: spacing.sm,
      marginBottom: spacing.md,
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
    training: { borderColor: colors.gold, borderStyle: 'dashed' as const },
  }));

  const cells = trainingUnlocked
    ? [...ZONES, { id: 'training' as const, label: 'Entraînement', hint: 'Sans récompense or' }]
    : ZONES;

  return (
    <View style={styles.grid} accessibilityRole="menu">
      {cells.map((z) => (
        <Pressable
          key={z.id}
          style={({ pressed }) => [
            styles.cell,
            z.id === 'training' && styles.training,
            pressed && { opacity: 0.85 },
          ]}
          onPress={() => onZone(z.id)}
          accessibilityRole="button"
          accessibilityLabel={`${z.label} — ${z.hint}`}
        >
          <Text style={styles.label}>{z.label}</Text>
          <Text style={styles.hint}>{z.hint}</Text>
        </Pressable>
      ))}
    </View>
  );
}