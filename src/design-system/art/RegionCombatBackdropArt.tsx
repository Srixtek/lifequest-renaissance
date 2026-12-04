import React from 'react';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { ep } from './eloriaPalette';
import { colors } from '../theme';
import { REGION_BACKDROP_RENDERERS } from './regionBackdropScenes';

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

/** Décor de combat par région — ciel, relief, sol et premier plan (pas seulement un dégradé). */
export function RegionCombatBackdropArt({ regionId, width, height }: Props) {
  const key = regionId ?? 'default';
  const [top, bottom] = REGION_TINT[key] ?? REGION_TINT.default;
  const Scene = REGION_BACKDROP_RENDERERS[key];
  const groundY = height * 0.62;

  return (
    <Svg width={width} height={height} style={{ position: 'absolute', top: 0, left: 0 }} pointerEvents="none">
      <Defs>
        <LinearGradient id={`regionBg-${key}`} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={top} />
          <Stop offset="0.65" stopColor={bottom} />
          <Stop offset="1" stopColor={colors.bg} />
        </LinearGradient>
        <LinearGradient id={`regionGround-${key}`} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={bottom} stopOpacity="0.5" />
          <Stop offset="1" stopColor="#050A09" stopOpacity="0.95" />
        </LinearGradient>
      </Defs>
      <Rect x={0} y={0} width={width} height={height} fill={`url(#regionBg-${key})`} />
      {Scene ? <Scene width={width} height={height} groundY={groundY} /> : null}
      <Rect x={0} y={groundY + 8} width={width} height={height - groundY} fill={`url(#regionGround-${key})`} opacity={0.75} />
    </Svg>
  );
}