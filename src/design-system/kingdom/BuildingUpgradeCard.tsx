import { Text, View } from 'react-native';
import { Body, Button } from '../ui';
import { spacing, typography, useThemedStyles } from '../theme';

type Props = {
  label: string;
  levelLabel: string;
  level: number;
  effectSummary: string;
  nextLevel: number | null;
  upgradeCost: number | null;
  canUpgrade: boolean;
  busy: boolean;
  confirmOpen: boolean;
  onRequestUpgrade: () => void;
  onConfirm: () => void;
  onCancelConfirm: () => void;
};

/** Carte d’amélioration bâtiment royaume (bastion, remparts, forge). */
export function BuildingUpgradeCard({
  label,
  levelLabel,
  level,
  effectSummary,
  nextLevel,
  upgradeCost,
  canUpgrade,
  busy,
  confirmOpen,
  onRequestUpgrade,
  onConfirm,
  onCancelConfirm,
}: Props) {
  const styles = useThemedStyles((colors) => ({
    wrap: { marginBottom: spacing.md },
    title: { ...typography.subtitle, color: colors.gold, marginBottom: spacing.xs },
    meta: { ...typography.caption, color: colors.muted, marginBottom: spacing.sm, lineHeight: 18 },
    actions: { gap: spacing.xs, marginTop: spacing.xs },
  }));

  return (
    <View accessibilityRole="summary">
      <Text style={styles.title}>
        {label} · {levelLabel} (niv. {level})
      </Text>
      <Text style={styles.meta}>{effectSummary}</Text>
      {nextLevel != null && upgradeCost != null ? (
        confirmOpen ? (
          <View style={styles.actions}>
            <Body>Dépenser {upgradeCost} or ?</Body>
            <Button label="Confirmer" disabled={busy || !canUpgrade} onPress={onConfirm} />
            <Button label="Annuler" variant="ghost" onPress={onCancelConfirm} />
          </View>
        ) : (
          <Button
            label={canUpgrade ? `Améliorer · ${upgradeCost} or` : `Améliorer · ${upgradeCost} or (insuffisant)`}
            variant={canUpgrade ? 'primary' : 'secondary'}
            disabled={busy || !canUpgrade}
            onPress={onRequestUpgrade}
          />
        )
      ) : (
        <Body muted>Niveau maximum.</Body>
      )}
    </View>
  );
}