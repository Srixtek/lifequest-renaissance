import React, { useEffect, useRef } from 'react';
import { Animated, StyleSheet, View } from 'react-native';
import Svg, { Circle, Defs, Ellipse, LinearGradient, Path, Rect, Stop } from 'react-native-svg';
import {
  FORGE_EQUIPMENT_BY_ID,
  type ForgeEquipmentDef,
} from '../../../data/content/forgeEquipmentCatalog';
import { colors } from '../../theme';
import { useReduceMotion } from '../../useReduceMotion';
import { catalogArtVariant, RARITY_ACCENTS, slotArtKind } from './equipmentArtPaths';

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
    <View style={[styles.frame, { width: size, height: size, borderRadius: size * 0.16 }]}>
      <Svg width={size} height={size} viewBox="0 0 64 64">
        <Rect x="8" y="8" width="48" height="48" rx="8" fill={colors.mist} opacity={0.4} />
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
  const variant = catalogArtVariant(def.id, kind);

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
    <View style={[styles.frame, { width: size, height: size, borderRadius: size * 0.16 }]}>
      {highlight && !reduceMotion ? (
        <Animated.View
          pointerEvents="none"
          style={[
            StyleSheet.absoluteFill,
            {
              borderRadius: size * 0.16,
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
        <Rect x="4" y="4" width="56" height="56" rx="10" fill={colors.card} stroke={colors.lineBright} strokeWidth="1" />
        <SlotSilhouette kind={kind} variant={variant} fill={`url(#eqg-${def.id})`} gem={accent.gem} />
      </Svg>
    </View>
  );
}

function SlotSilhouette({
  kind,
  variant,
  fill,
  gem,
}: {
  kind: ReturnType<typeof slotArtKind>;
  variant: number;
  fill: string;
  gem?: string;
}) {
  switch (kind) {
    case 'blade':
      return <BladeShape variant={variant} fill={fill} gem={gem} />;
    case 'armor':
      return <ArmorShape variant={variant} fill={fill} gem={gem} />;
    case 'charm':
      return <CharmShape variant={variant} fill={fill} gem={gem} />;
    case 'helm':
      return <HelmShape variant={variant} fill={fill} gem={gem} />;
    default:
      return <BootShape variant={variant} fill={fill} gem={gem} />;
  }
}

function BladeShape({ variant, fill, gem }: { variant: number; fill: string; gem?: string }) {
  const curves = [
    'M44 12 L48 48 L38 52 L34 20 Z',
    'M40 14 L46 50 L36 50 L32 18 Z',
    'M42 10 L50 46 L40 54 L30 16 Z',
    'M46 16 L48 44 L40 52 L36 22 Z',
    'M38 12 L44 48 L34 46 L28 18 Z',
  ];
  return (
    <>
      <Path d={curves[variant] ?? curves[0]} fill={fill} stroke={colors.ink} strokeWidth="0.6" opacity={0.95} />
      <Rect x="28" y="42" width="14" height="6" rx="1" fill={fill} opacity={0.85} />
      {gem ? <Circle cx="42" cy="18" r="3" fill={gem} /> : null}
    </>
  );
}

function ArmorShape({ variant, fill, gem }: { variant: number; fill: string; gem?: string }) {
  const shapes = [
    'M20 18 H44 L48 52 H16 Z',
    'M18 20 H46 L50 50 H14 Z',
    'M22 16 H42 L46 54 H18 Z',
    'M24 22 H40 L44 48 H20 Z',
    'M16 24 H48 L52 46 H12 Z',
  ];
  return (
    <>
      <Path d={shapes[variant] ?? shapes[0]} fill={fill} stroke={colors.ink} strokeWidth="0.6" />
      <Path d="M32 24 V48" stroke={colors.cardHighlight} strokeWidth="1.2" opacity={0.5} />
      {gem ? <Ellipse cx="32" cy="30" rx="4" ry="3" fill={gem} /> : null}
    </>
  );
}

function CharmShape({ variant, fill, gem }: { variant: number; fill: string; gem?: string }) {
  const angles = [0, 36, 72, 108, 144];
  const rot = angles[variant] ?? 0;
  return (
    <>
      <Circle cx="32" cy="32" r="18" fill={fill} stroke={colors.goldDim} strokeWidth="1" transform={`rotate(${rot} 32 32)`} />
      <Circle cx="32" cy="32" r="8" fill={colors.card} opacity={0.35} />
      {gem ? <Circle cx="32" cy="32" r="4" fill={gem} /> : null}
    </>
  );
}

function HelmShape({ variant, fill, gem }: { variant: number; fill: string; gem?: string }) {
  const tops = [
    'M18 34 Q32 10 46 34 Z',
    'M16 36 Q32 8 48 36 Z',
    'M20 32 Q32 12 44 32 Z',
    'M14 35 Q32 6 50 35 Z',
    'M22 30 Q32 14 42 30 Z',
    'M12 36 Q32 4 52 36 Z',
    'M24 33 Q32 16 40 33 Z',
    'M18 38 Q32 2 46 38 Z',
  ];
  const visorY = 36 + (variant % 3) * 2;
  return (
    <>
      <Path d={tops[variant] ?? tops[0]} fill={fill} stroke={colors.ink} strokeWidth="0.6" />
      <Rect x="22" y={visorY} width="20" height="8" rx="2" fill={colors.mist} opacity={0.65} />
      {gem ? <Circle cx="32" cy="22" r="3.5" fill={gem} /> : null}
    </>
  );
}

function BootShape({ variant, fill, gem }: { variant: number; fill: string; gem?: string }) {
  const heel = 46 + (variant % 2) * 2;
  return (
    <>
      <Path
        d={`M26 16 H38 L40 40 H28 Z M24 ${heel} Q32 ${heel + 6} 42 ${heel} L40 40 H26 Z`}
        fill={fill}
        stroke={colors.ink}
        strokeWidth="0.6"
      />
      {variant % 2 === 0 ? <Path d="M28 28 H36" stroke={colors.cardHighlight} strokeWidth="1" /> : null}
      {gem ? <Rect x="30" y="20" width="4" height="4" rx="1" fill={gem} /> : null}
    </>
  );
}

const styles = StyleSheet.create({
  frame: {
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: colors.lineBright,
    backgroundColor: colors.bgElevated,
    alignItems: 'center',
    justifyContent: 'center',
  },
});