import React from 'react';
import Svg, { Circle, Defs, LinearGradient, Path, Stop } from 'react-native-svg';
import { ep } from './eloriaPalette';
import { colors } from '../theme';

type RegionDot = {
  id: string;
  index: number;
  unlocked: boolean;
  cleared: boolean;
  current: boolean;
};

type Props = {
  width: number;
  height?: number;
  regions: RegionDot[];
};

/** Chemin stylisé des 10 régions — remplace les glyphes verrou en liste. */
export function CampaignRegionPathArt({ width, height = 56, regions }: Props) {
  const step = width / Math.max(regions.length, 1);
  const y = height * 0.55;
  const pathD = regions
    .map((_, i) => {
      const x = 16 + i * step;
      return i === 0 ? `M${x} ${y}` : `L${x} ${y}`;
    })
    .join(' ');

  return (
    <Svg width={width} height={height} viewBox={`0 0 ${width} ${height}`}>
      <Defs>
        <LinearGradient id="pathTrail" x1="0" y1="0" x2="1" y2="0">
          <Stop offset="0" stopColor={ep.pathDust} stopOpacity="0.3" />
          <Stop offset="1" stopColor={colors.gold} stopOpacity="0.55" />
        </LinearGradient>
      </Defs>
      <Path d={pathD} stroke="url(#pathTrail)" strokeWidth="4" fill="none" strokeLinecap="round" />
      {regions.map((r, i) => {
        const x = 16 + i * step;
        const fill = r.current ? colors.goldBright : r.cleared ? colors.emerald : r.unlocked ? colors.copper : colors.muted;
        return (
          <Circle
            key={r.id}
            cx={x}
            cy={y}
            r={r.current ? 7 : 5}
            fill={fill}
            opacity={r.unlocked ? 1 : 0.45}
            stroke={colors.ink}
            strokeWidth="0.5"
          />
        );
      })}
    </Svg>
  );
}