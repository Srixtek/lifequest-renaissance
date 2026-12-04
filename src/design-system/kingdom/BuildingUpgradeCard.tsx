import { useEffect, useRef } from 'react';
import { Animated, Text, useWindowDimensions, View } from 'react-native';
import type { KingdomBuildingId } from '../../data/content/kingdomBuildings';
import { Body, Button } from '../ui';
import { FantasyPanel } from '../FantasyPanel';
import { GameIcon } from '../GameIcon';
import type { EloriaIconId } from '../gameIconRegistry';
import { ProgressBar } from '../ProgressBar';
import { spacing, typography, useColors, useThemedStyles } from '../theme';
import { BuildingSceneArt } from '../art/BuildingSceneArt';
import { useReduceMotion } from '../useReduceMotion';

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
  maxLevel: number;
  effectSummary: string;
  nextEffectSummary?: string | null;
  nextLevel: number | null;
  upgradeCost: number | null;
  canUpgrade: boolean;
  busy: boolean;
  confirmOpen: boolean;
  onRequestUpgrade: () => void;
  onConfirm: () => void;
  onCancelConfirm: () => void;
};

/** Carte d’amélioration bâtiment royaume (bastion, remparts, forge, entraînement). */
export function BuildingUpgradeCard({
  buildingId,
  label,
  levelLabel,
  level,
  maxLevel,
  effectSummary,
  nextEffectSummary,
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
  const { width: windowW } = useWindowDimensions();
  const sceneW = Math.min(320, Math.max(280, Math.floor(windowW - 48)));
  const reduceMotion = useReduceMotion();
  const prevLevel = useRef(level);
  const flash = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (level > prevLevel.current && !reduceMotion) {
      flash.setValue(0);
      Animated.sequence([
        Animated.timing(flash, { toValue: 1, duration: 220, useNativeDriver: true }),
        Animated.timing(flash, { toValue: 0, duration: 480, useNativeDriver: true }),
      ]).start();
    }
    prevLevel.current = level;
  }, [flash, level, reduceMotion]);

  const flashScale = flash.interpolate({ inputRange: [0, 1], outputRange: [1, 1.04] });
  const styles = useThemedStyles((colors) => ({
    wrap: { marginBottom: spacing.md },
    sceneWrap: { marginBottom: spacing.sm, alignItems: 'center', borderRadius: 12, overflow: 'hidden' },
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
    bonusRow: { marginBottom: spacing.xs },
    bonusLabel: { ...typography.caption, color: colors.muted, fontWeight: '700' },
    bonusVal: { ...typography.caption, color: colors.ink },
    actions: { gap: spacing.xs, marginTop: spacing.xs },
  }));

  const levelProgress = maxLevel > 0 ? level / maxLevel : 0;

  return (
    <View style={styles.wrap} accessibilityRole="summary">
      <FantasyPanel>
        <Animated.View style={[styles.sceneWrap, { transform: [{ scale: flashScale }], opacity: flash.interpolate({ inputRange: [0, 1], outputRange: [1, 0.92] }) }]}>
          <BuildingSceneArt buildingId={buildingId} level={level} width={sceneW} height={148} variant="hero" />
        </Animated.View>
        <View style={styles.head}>
          <GameIcon id={BUILDING_ICON[buildingId]} size={36} color={palette.gold} accessibilityLabel={label} />
          <View style={{ flex: 1 }}>
            <Text style={styles.title} numberOfLines={2}>
              {label}
            </Text>
            <Text style={styles.meta}>{levelLabel}</Text>
          </View>
          <View style={styles.levelPill}>
            <Text style={styles.levelPillText}>
              niv. {level}/{maxLevel}
            </Text>
          </View>
        </View>
        <ProgressBar progress={levelProgress} label={`Niveau ${level} sur ${maxLevel}`} height={8} />
        <View style={styles.bonusRow}>
          <Text style={styles.bonusLabel}>Bonus actuel</Text>
          <Text style={styles.bonusVal}>{effectSummary}</Text>
        </View>
        {nextEffectSummary ? (
          <View style={styles.bonusRow}>
            <Text style={styles.bonusLabel}>Prochain niveau</Text>
            <Text style={styles.bonusVal}>{nextEffectSummary}</Text>
          </View>
        ) : (
          <Body muted>Niveau maximum atteint.</Body>
        )}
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
        ) : null}
      </FantasyPanel>
    </View>
  );
}