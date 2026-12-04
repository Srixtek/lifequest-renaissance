import React from 'react';
import { View } from 'react-native';
import Svg, { Circle, Ellipse, Path, Rect } from 'react-native-svg';
import type { CombatPotionId } from '../../../data/content/combatPotions';
import { colors } from '../../theme';

const TINT: Record<CombatPotionId, { liquid: string; glow: string }> = {
  potion_heal: { liquid: '#4A9A6A', glow: '#7EC8A8' },
  potion_focus: { liquid: '#4A7AB8', glow: '#8AB8E8' },
  potion_guard: { liquid: '#9A7A3A', glow: '#D4B060' },
};

type Props = { potionId: CombatPotionId; size?: number };

/** Illustration potion combat — flacon distinct par type (V1-10H-R4). */
export function CombatPotionArt({ potionId, size = 40 }: Props) {
  const tint = TINT[potionId];
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <Svg width={size} height={size} viewBox="0 0 64 64">
        <Ellipse cx="32" cy="52" rx="14" ry="4" fill="#000" opacity={0.2} />
        <Rect x="26" y="10" width="12" height="8" rx="2" fill={colors.copperDim} />
        <Path
          d="M22 20 H42 L38 50 H26 Z"
          fill={tint.liquid}
          stroke={colors.lineBright}
          strokeWidth="0.8"
        />
        <Ellipse cx="32" cy="32" rx="7" ry="10" fill={tint.glow} opacity={0.45} />
        <Circle cx="28" cy="28" r="3" fill="#FFF" opacity={0.35} />
      </Svg>
    </View>
  );
}