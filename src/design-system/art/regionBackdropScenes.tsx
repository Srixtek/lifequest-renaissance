import React from 'react';
import Svg, { Circle, Ellipse, G, Path, Rect } from 'react-native-svg';
import { colors } from '../theme';
import { ep } from './eloriaPalette';

type LayerProps = { width: number; height: number; groundY: number };

export function ForestBackdrop({ width, height, groundY }: LayerProps) {
  return (
    <G opacity={0.92}>
      <Path d={`M0 ${groundY} Q${width * 0.2} ${groundY - 40} ${width * 0.4} ${groundY - 12} T${width} ${groundY} V${height} H0 Z`} fill={ep.hillNear} />
      {[
        [width * 0.12, 58],
        [width * 0.35, 72],
        [width * 0.62, 54],
        [width * 0.82, 68],
      ].map(([x, h], i) => (
        <G key={i}>
          <Path d={`M${x} ${groundY + 4} L${x + 14} ${groundY - h} L${x + 28} ${groundY + 4} Z`} fill={ep.moss} opacity={0.85} />
          <Ellipse cx={x + 50} cy={groundY - h * 0.4} rx={28} ry={16} fill="#2A4A40" opacity={0.25} />
        </G>
      ))}
      <Rect x={0} y={groundY - 8} width={width} height={12} fill={ep.bark} opacity={0.35} />
    </G>
  );
}

export function DunesBackdrop({ width, height, groundY }: LayerProps) {
  return (
    <G>
      <Path d={`M0 ${groundY + 20} Q${width * 0.25} ${groundY - 30} ${width * 0.55} ${groundY} T${width} ${groundY + 16} V${height} H0 Z`} fill="#5C4A2A" opacity={0.7} />
      <Path d={`M0 ${groundY + 8} Q${width * 0.4} ${groundY - 18} ${width} ${groundY + 6} V${height} H0 Z`} fill="#7A6438" opacity={0.55} />
      {[
        [width * 0.25, 12],
        [width * 0.7, 18],
      ].map(([x, r], i) => (
        <Ellipse key={i} cx={x} cy={groundY - 4} rx={r * 3} ry={r} fill={ep.stoneDark} opacity={0.8} />
      ))}
    </G>
  );
}

export function JadeBackdrop({ width, height, groundY }: LayerProps) {
  return (
    <G>
      <Ellipse cx={width * 0.3} cy={groundY + 10} rx={width * 0.35} ry={18} fill="#1E4A40" opacity={0.65} />
      <Ellipse cx={width * 0.75} cy={groundY + 6} rx={width * 0.28} ry={14} fill="#1A3D38" opacity={0.55} />
      <Path d={`M0 ${groundY} L${width} ${groundY} V${height} H0 Z`} fill="#152822" opacity={0.9} />
      {[
        [40, 50],
        [width - 60, 44],
      ].map(([x, h], i) => (
        <Path key={i} d={`M${x} ${groundY} Q${x + 8} ${groundY - h} ${x + 16} ${groundY + 4} Z`} fill={ep.moss} opacity={0.75} />
      ))}
    </G>
  );
}

export function WindBackdrop({ width, height, groundY }: LayerProps) {
  return (
    <G>
      <Path d={`M0 ${groundY - 50} L${width * 0.3} ${groundY - 90} L${width * 0.55} ${groundY - 40} L${width} ${groundY - 70} V${groundY} H0 Z`} fill="#2A4A52" opacity={0.65} />
      <Path d={`M0 ${groundY} L${width} ${groundY + 6} V${height} H0 Z`} fill={ep.stoneDark} opacity={0.85} />
      <Path d={`M${width * 0.1} ${groundY - 20} Q${width * 0.45} ${groundY - 45} ${width * 0.85} ${groundY - 25}`} stroke={colors.mist} strokeWidth="1" fill="none" opacity={0.35} />
    </G>
  );
}

export function AzurBackdrop({ width, height, groundY }: LayerProps) {
  return (
    <G>
      {[0.15, 0.42, 0.68].map((pct, i) => (
        <G key={i}>
          <Rect x={width * pct} y={groundY - 64 - i * 8} width={12} height={64 + i * 6} fill={ep.stone} opacity={0.5 + i * 0.1} />
          <Rect x={width * pct + 16} y={groundY - 48} width={10} height={48} fill={ep.stoneDark} opacity={0.45} />
        </G>
      ))}
      <Path d={`M0 ${groundY + 12} H${width} V${height} H0 Z`} fill="#1A2830" opacity={0.9} />
      <Ellipse cx={width * 0.55} cy={groundY - 10} rx={width * 0.2} ry={8} fill={ep.stoneDark} opacity={0.7} />
    </G>
  );
}

export function EmberBackdrop({ width, height, groundY }: LayerProps) {
  return (
    <G>
      <Path d={`M0 ${groundY + 16} Q${width * 0.35} ${groundY - 40} ${width * 0.7} ${groundY - 10} T${width} ${groundY + 12} V${height} H0 Z`} fill="#4A2A1E" />
      {[
        [width * 0.2, 8],
        [width * 0.55, 10],
        [width * 0.82, 7],
      ].map(([x, r], i) => (
        <Circle key={i} cx={x} cy={groundY - 6} r={r} fill={colors.ember} opacity={0.7} />
      ))}
      <Path d={`M0 ${groundY} H${width}`} stroke={colors.warn} strokeWidth="2" opacity={0.35} />
    </G>
  );
}

export function FrostBackdrop({ width, height, groundY }: LayerProps) {
  return (
    <G>
      <Rect x={0} y={groundY - 4} width={width} height={height - groundY + 4} fill="#1C3040" opacity={0.9} />
      <Path d={`M0 ${groundY - 2} H${width}`} stroke="#9CC8E8" strokeWidth="3" opacity={0.55} />
      {[0.2, 0.5, 0.78].map((pct, i) => (
        <Path key={i} d={`M${width * pct} ${groundY - 20 - i * 12} L${width * pct + 10} ${groundY - 50 - i * 14} L${width * pct + 20} ${groundY - 18}`} fill="#C8E8F8" opacity={0.35} />
      ))}
    </G>
  );
}

export function ObsidianBackdrop({ width, height, groundY }: LayerProps) {
  return (
    <G>
      <Path d={`M${width * 0.08} ${groundY + 20} L${width * 0.32} ${groundY - 70} L${width * 0.48} ${groundY} L${width * 0.62} ${groundY - 85} L${width * 0.88} ${groundY + 10} Z`} fill="#14141E" opacity={0.95} />
      <Path d={`M0 ${groundY + 8} H${width} V${height} H0 Z`} fill="#0A0A10" />
      <Circle cx={width * 0.4} cy={groundY - 30} r={4} fill={colors.copper} opacity={0.4} />
    </G>
  );
}

export function EchoBackdrop({ width, height, groundY }: LayerProps) {
  return (
    <G>
      <Path d={`M0 ${groundY} Q${width * 0.25} ${groundY - 55} ${width * 0.5} ${groundY - 20} T${width} ${groundY} V${height} H0 Z`} fill="#3A2E4A" opacity={0.75} />
      {[0.18, 0.38, 0.58, 0.78].map((pct, i) => (
        <Ellipse key={i} cx={width * pct} cy={groundY - 30 - (i % 2) * 20} rx={22} ry={10} fill={ep.magic} opacity={0.12} />
      ))}
    </G>
  );
}

export function CitadelBackdrop({ width, height, groundY }: LayerProps) {
  return (
    <G>
      <Rect x={width * 0.18} y={groundY - 72} width={width * 0.64} height={18} fill={ep.stoneDark} stroke={colors.goldDim} strokeWidth="0.8" />
      {[
        [0.22, 56],
        [0.48, 78],
        [0.72, 60],
      ].map(([pct, h], i) => (
        <G key={i}>
          <Rect x={width * pct} y={groundY - h} width={width * 0.1} height={h} fill={ep.stone} />
          <Path d={`M${width * pct} ${groundY - h} L${width * pct + width * 0.05} ${groundY - h - 14} L${width * pct + width * 0.1} ${groundY - h} Z`} fill={colors.copperDim} />
        </G>
      ))}
      <Path d={`M0 ${groundY + 14} H${width} V${height} H0 Z`} fill="#1E1A14" opacity={0.92} />
    </G>
  );
}

export const REGION_BACKDROP_RENDERERS: Record<string, React.FC<LayerProps>> = {
  forest: ForestBackdrop,
  dunes: DunesBackdrop,
  jade: JadeBackdrop,
  wind: WindBackdrop,
  azur: AzurBackdrop,
  ember: EmberBackdrop,
  frost: FrostBackdrop,
  obsidian: ObsidianBackdrop,
  echo: EchoBackdrop,
  citadel: CitadelBackdrop,
};