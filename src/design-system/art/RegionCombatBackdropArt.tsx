import React from 'react';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { ep } from './eloriaPalette';
import { colors } from '../theme';

const REGION_TINT: Record<string, [string, string]> = {
  forest: ['#1A3528', '#0E1F1A'],
  dunes: ['#4A3A22', '#2A1E12'],
  jade: ['#1E4035', '#0C1F1A'],
  wind: ['#2A3A4A', '#141C28'],
  azur: ['#223858', '#121A2E'],
  ember: ['#4A2A1E', '#2A140E'],
  frost: ['#2E4A5A', '#162430'],
  obsidian: ['#1E1E28', '#0A0A12'],
  echo: ['#3A2E4A', '#1E1828'],
  citadel: ['#3A3228', '#1E1A14'],
  default: [ep.nightSkyMid, colors.bg],
};

type Props = {
  regionId?: string;
  width: number;
  height: number;
};

export function RegionCombatBackdropArt({ regionId, width, height }: Props) {
  const [top, bottom] = REGION_TINT[regionId ?? 'default'] ?? REGION_TINT.default;
  return (
    <Svg width={width} height={height} style={{ position: 'absolute', top: 0, left: 0 }} pointerEvents="none">
      <Defs>
        <LinearGradient id="regionBg" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={top} />
          <Stop offset="1" stopColor={bottom} />
        </LinearGradient>
      </Defs>
      <Rect x={0} y={0} width={width} height={height} fill="url(#regionBg)" opacity={0.92} />
    </Svg>
  );
}