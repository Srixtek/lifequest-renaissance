import { Text, View } from 'react-native';
import type { KingdomBuildingId } from '../../data/content/kingdomBuildings';
import { Body, Button } from '../ui';
import { FantasyPanel } from '../FantasyPanel';
import { GameIcon } from '../GameIcon';
import type { EloriaIconId } from '../gameIconRegistry';
import { spacing, typography, useColors, useThemedStyles } from '../theme';

const BUILDING_ICON: Record<KingdomBuildingId, EloriaIconId> = {
  bastion: 'zone_bastion',
  forge: 'zone_forge',
  remparts: 'zone_remparts',
  training: 'zone_training',
};

type Props = {
  buildingId: KingdomBuildingId;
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
  buildingId,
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
  const palette = useColors();
  const styles = useThemedStyles((colors) => ({
    wrap: { marginBottom: spacing.md },
    head: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginBottom: spacing.xs },
    levelPill: {
      borderRadius: 6,
      borderWidth: 1,
      borderColor: colors.goldDim,
      paddingHorizontal: 8,
      paddingVertical: 2,
      backgroundColor: colors.bgElevated,
    },
    levelPillText: { ...typography.caption, color: colors.gold, fontWeight: '800' },
    title: { ...typography.subtitle, color: colors.gold, flexShrink: 1 },
    meta: { ...typography.caption, color: colors.muted, marginBottom: spacing.sm, lineHeight: 18 },
    actions: { gap: spacing.xs, marginTop: spacing.xs },
  }));

  return (
    <View style={styles.wrap} accessibilityRole="summary">
      <FantasyPanel>
        <View style={styles.head}>
          <GameIcon id={BUILDING_ICON[buildingId]} size={36} color={palette.gold} accessibilityLabel={label} />
          <View style={{ flex: 1 }}>
            <Text style={styles.title} numberOfLines={2}>
              {label}
            </Text>
            <Text style={styles.meta}>{levelLabel}</Text>
          </View>
          <View style={styles.levelPill}>
            <Text style={styles.levelPillText}>niv. {level}</Text>
          </View>
        </View>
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
      </FantasyPanel>
    </View>
  );
}