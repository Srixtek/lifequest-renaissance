import React, { useEffect, useRef } from 'react';
import { Animated, StyleSheet, View } from 'react-native';
import Svg, { Circle, Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import {
  FORGE_EQUIPMENT_BY_ID,
  type ForgeEquipmentDef,
} from '../../../data/content/forgeEquipmentCatalog';
import { colors } from '../../theme';
import { useReduceMotion } from '../../useReduceMotion';
import { catalogArtVariant, RARITY_ACCENTS, slotArtKind } from './equipmentArtPaths';
import { EQUIPMENT_CATALOG_ART_MAP } from './equipmentCatalogArtMap';
import { EquipmentFamilyArt } from './equipmentFamilyArt';

type Props = {
  catalogId: string;
  size?: number;
  /** Surbrillance légère (favori, slot sélectionné). */
  highlight?: boolean;
};

export function EquipmentItemArt({ catalogId, size = 56, highlight }: Props) {
  const def = FORGE_EQUIPMENT_BY_ID[catalogId];
  if (!def) return <Placeholder size={size} />;
  return <EquipmentArtInner def={def} size={size} highlight={highlight} />;
}

function Placeholder({ size }: { size: number }) {
  return (
    <View style={[styles.frame, { width: size, height: size, borderRadius: size * 0.14 }]}>
      <Svg width={size} height={size} viewBox="0 0 64 64">
        <Rect x="10" y="10" width="44" height="44" rx="8" fill={colors.mist} opacity={0.35} />
      </Svg>
    </View>
  );
}

function EquipmentArtInner({
  def,
  size,
  highlight,
}: {
  def: ForgeEquipmentDef;
  size: number;
  highlight?: boolean;
}) {
  const reduceMotion = useReduceMotion();
  const pulse = useRef(new Animated.Value(0)).current;
  const accent = RARITY_ACCENTS[def.rarity];
  const kind = slotArtKind(def.slot);
  const mapping = EQUIPMENT_CATALOG_ART_MAP[def.id];
  const family = mapping?.family ?? 'épée longue';
  const bootVariant = kind === 'boot' ? catalogArtVariant(def.id, kind) : 0;

  useEffect(() => {
    if (reduceMotion || !highlight) return;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 1, duration: 1400, useNativeDriver: true }),
        Animated.timing(pulse, { toValue: 0, duration: 1400, useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [highlight, pulse, reduceMotion]);

  const glowOpacity = pulse.interpolate({ inputRange: [0, 1], outputRange: [0.15, 0.5] });

  return (
    <View style={[styles.frame, { width: size, height: size, borderRadius: size * 0.14 }]}>
      {highlight && !reduceMotion ? (
        <Animated.View
          pointerEvents="none"
          style={[
            StyleSheet.absoluteFill,
            {
              borderRadius: size * 0.14,
              backgroundColor: accent.gem ?? accent.primary,
              opacity: glowOpacity,
            },
          ]}
        />
      ) : null}
      <Svg width={size} height={size} viewBox="0 0 64 64">
        <Defs>
          <LinearGradient id={`eqg-${def.id}`} x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={accent.primary} />
            <Stop offset="1" stopColor={accent.secondary} />
          </LinearGradient>
        </Defs>
        <Rect x="5" y="5" width="54" height="54" rx="9" fill={colors.bgElevated} opacity={0.55} />
        <EquipmentFamilyArt
          family={family}
          fill={`url(#eqg-${def.id})`}
          gem={accent.gem}
          bootVariant={bootVariant}
        />
        {accent.gem && kind === 'charm' ? (
          <Circle cx="52" cy="12" r="2" fill={accent.gem} opacity={0.9} />
        ) : null}
      </Svg>
    </View>
  );
}

const styles = StyleSheet.create({
  frame: {
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: colors.lineBright,
    backgroundColor: colors.card,
    alignItems: 'center',
    justifyContent: 'center',
  },
});