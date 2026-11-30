import React, { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { BastionSceneArt } from './art/BastionSceneArt';
import { computeKingdomSceneLayout, computeKingdomSceneLayoutFromWidth } from './kingdomSceneLayout';
import { spacing, typography, useThemedStyles } from './theme';

export type KingdomZone = 'forge' | 'combat' | 'forest' | 'bastion' | 'training' | 'remparts';

type Props = {
  forgeLevel: number;
  bastionLevel?: number;
  rempartsLevel?: number;
  trainingLevel?: number;
  onZone: (zone: KingdomZone) => void;
  height?: number;
};

export function KingdomScene({
  forgeLevel,
  bastionLevel = 0,
  rempartsLevel = 0,
  trainingLevel = 0,
  onZone,
  height = 276,
}: Props) {
  const styles = useThemedStyles((colors) => ({
  wrap: {
    width: '100%',
    borderRadius: 16,
    overflow: 'hidden',
    marginBottom: spacing.md,
    position: 'relative',
    backgroundColor: colors.bg,
    borderWidth: 1,
    borderColor: colors.lineBright,
  },
  forestSlot: {
    position: 'absolute',
    left: 6,
    top: 10,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: 'rgba(7,15,14,0.72)',
  },
  forestTag: { ...typography.caption, color: colors.emerald, fontSize: 11 },
  hit: {
    position: 'absolute',
    minHeight: 48,
    minWidth: 48,
  },
}));

  const { width: screenWidth } = useWindowDimensions();
  const [measuredSceneWidth, setMeasuredSceneWidth] = useState<number | null>(null);
  const layout = useMemo(
    () => measuredSceneWidth === null
      ? computeKingdomSceneLayout(screenWidth, height)
      : computeKingdomSceneLayoutFromWidth(measuredSceneWidth, height),
    [screenWidth, height, measuredSceneWidth],
  );
  const { buildingSpriteDp, hitboxes, columns } = layout;

  const centers = useMemo(
    () => ({
      combat: columns.combat.centerX,
      camp: columns.camp.centerX,
      forge: columns.forge.centerX,
    }),
    [columns],
  );

  return (
    <View
      style={[styles.wrap, { height }]}
      accessibilityRole="image"
      accessibilityLabel="Bastion d'Eloria, village nocturne"
      onLayout={({ nativeEvent }) => {
        const w = Math.round(nativeEvent.layout.width);
        if (w > 0 && w !== measuredSceneWidth) setMeasuredSceneWidth(w);
      }}
    >
      <BastionSceneArt
        width={layout.sceneWidth}
        height={height}
        forgeLevel={forgeLevel}
        bastionLevel={bastionLevel}
        rempartsLevel={rempartsLevel}
        trainingLevel={trainingLevel}
        centers={centers}
        buildingDp={buildingSpriteDp}
      />

      <Pressable
        style={styles.forestSlot}
        onPress={() => onZone('forest')}
        accessibilityRole="button"
        accessibilityLabel="Campagne d'Eloria — Forêt des Brumes"
      >
        <Text style={styles.forestTag}>Forêt — Campagne</Text>
      </Pressable>

      <Pressable
        style={[styles.hit, hitboxes.combat]}
        onPress={() => onZone('combat')}
        accessibilityRole="button"
        accessibilityLabel="Arène de combat"
      />
      <Pressable
        style={[styles.hit, hitboxes.camp]}
        onPress={() => onZone('bastion')}
        accessibilityRole="button"
        accessibilityLabel="Bastion — améliorations"
      />
      {trainingLevel >= 1 ? (
        <Pressable
          style={[
            styles.hit,
            {
              left: hitboxes.camp.left + hitboxes.camp.width * 0.58,
              top: hitboxes.camp.top,
              width: hitboxes.camp.width * 0.42,
              height: hitboxes.camp.height,
            },
          ]}
          onPress={() => onZone('training')}
          accessibilityRole="button"
          accessibilityLabel="Cour d'entraînement"
        />
      ) : null}
      <Pressable
        style={[styles.hit, hitboxes.forge]}
        onPress={() => onZone('forge')}
        accessibilityRole="button"
        accessibilityLabel="Forge"
      />
    </View>
  );
}
