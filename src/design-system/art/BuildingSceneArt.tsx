import React from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, {
  Circle,
  Defs,
  Ellipse,
  G,
  LinearGradient,
  Path,
  RadialGradient,
  Rect,
  Stop,
} from 'react-native-svg';
import type { KingdomBuildingId } from '../../data/content/kingdomBuildings';
import { ep } from './eloriaPalette';
import { colors } from '../theme';
import { KenneySpriteImage } from './KenneySpriteImage';
import { KENNEY } from '../../data/content/kingdomAssets';

export type BuildingSceneArtProps = {
  buildingId: KingdomBuildingId;
  level: number;
  width: number;
  height: number;
  /** Cartes compactes royaume vs illustration pleine largeur. */
  variant?: 'card' | 'hero';
};

const clampLv = (level: number) => Math.max(0, Math.min(2, Math.floor(level)));

/** Illustration bâtiment royaume — compositions SVG + sprites Kenney (niveaux 0→2). */
export function BuildingSceneArt({
  buildingId,
  level,
  width,
  height,
  variant = 'card',
}: BuildingSceneArtProps) {
  const lv = clampLv(level);
  const groundY = height * (variant === 'hero' ? 0.72 : 0.78);
  const cx = width / 2;
  const scale = variant === 'hero' ? 1.15 : 0.92;

  return (
    <View
      style={[styles.wrap, { width, height, borderRadius: variant === 'card' ? 8 : 12 }]}
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no"
    >
      <Svg width={width} height={height} viewBox={`0 0 ${width} ${height}`}>
        <Defs>
          <LinearGradient id={`bsky-${buildingId}`} x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={ep.nightSkyTop} />
            <Stop offset="0.55" stopColor={ep.nightSkyMid} />
            <Stop offset="1" stopColor={colors.bg} />
          </LinearGradient>
          <LinearGradient id={`bground-${buildingId}`} x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={ep.moss} stopOpacity="0.35" />
            <Stop offset="1" stopColor="#070F0E" stopOpacity="0.95" />
          </LinearGradient>
          <RadialGradient id={`bforgeglow-${buildingId}`} cx="50%" cy="70%" r="45%">
            <Stop offset="0" stopColor={ep.forgeFire} stopOpacity={lv >= 1 ? 0.45 : 0} />
            <Stop offset="1" stopColor={ep.forgeFire} stopOpacity="0" />
          </RadialGradient>
        </Defs>
        <Rect x={0} y={0} width={width} height={height} fill={`url(#bsky-${buildingId})`} />
        <Path
          d={`M0 ${groundY + 6} Q${width * 0.3} ${groundY - 14} ${width * 0.55} ${groundY - 4} T${width} ${groundY + 8} V${height} H0 Z`}
          fill={ep.hillFar}
          opacity={0.7}
        />
        <Rect x={0} y={groundY + 10} width={width} height={height - groundY} fill={`url(#bground-${buildingId})`} />

        {buildingId === 'bastion' ? <BastionLayers cx={cx} groundY={groundY} lv={lv} scale={scale} w={width} /> : null}
        {buildingId === 'forge' ? (
          <>
            {lv >= 1 ? (
              <Ellipse cx={cx} cy={groundY - 38 * scale} rx={48 * scale} ry={32 * scale} fill={`url(#bforgeglow-${buildingId})`} />
            ) : null}
            <ForgeLayers cx={cx} groundY={groundY} lv={lv} scale={scale} />
          </>
        ) : null}
        {buildingId === 'remparts' ? <RempartsLayers cx={cx} groundY={groundY} lv={lv} scale={scale} w={width} /> : null}
        {buildingId === 'training' ? <TrainingLayers cx={cx} groundY={groundY} lv={lv} scale={scale} w={width} /> : null}

        <Ellipse cx={cx} cy={groundY + 8} rx={width * 0.28} ry={6} fill="#000" opacity={0.35} />
      </Svg>
      {buildingId === 'bastion' && lv >= 1 ? (
        <View style={[styles.spriteLayer, { left: cx - 28 * scale, top: groundY - 72 * scale }]}>
          <KenneySpriteImage
            source={lv >= 2 ? KENNEY.buildingTowerRestored : KENNEY.buildingTowerRuins}
            size={Math.round(56 * scale)}
          />
        </View>
      ) : null}
      {buildingId === 'forge' && lv >= 1 ? (
        <View style={[styles.spriteLayer, { left: cx - 22 * scale, top: groundY - 40 * scale }]}>
          <KenneySpriteImage source={KENNEY.forgeAnvil} size={Math.round(44 * scale)} />
        </View>
      ) : null}
    </View>
  );
}

function BastionLayers({
  cx,
  groundY,
  lv,
  scale,
  w,
}: {
  cx: number;
  groundY: number;
  lv: number;
  scale: number;
  w: number;
}) {
  const bw = 52 * scale;
  if (lv === 0) {
    return (
      <G opacity={0.9}>
        <Path
          d={`M${cx - bw * 0.5} ${groundY} L${cx - bw * 0.2} ${groundY - 28 * scale} L${cx + bw * 0.25} ${groundY - 18 * scale} L${cx + bw * 0.45} ${groundY} Z`}
          fill={ep.stoneDark}
          stroke={colors.line}
          strokeWidth="0.6"
        />
        <Rect x={cx - bw * 0.08} y={groundY - 22 * scale} width={bw * 0.16} height={22 * scale} fill={colors.mist} opacity={0.4} />
        <Path d={`M${cx + bw * 0.15} ${groundY - 10 * scale} L${cx + bw * 0.35} ${groundY - 32 * scale} L${cx + bw * 0.5} ${groundY - 8 * scale} Z`} fill="#2A403C" opacity={0.75} />
      </G>
    );
  }
  return (
    <G>
      <Rect
        x={cx - bw * 0.55}
        y={groundY - 18 * scale}
        width={bw * 1.1}
        height={12 * scale}
        fill={ep.stoneDark}
        stroke={colors.goldDim}
        strokeWidth="0.5"
        opacity={lv >= 2 ? 1 : 0.82}
      />
      <Path d={`M${cx - bw * 0.35} ${groundY} V${groundY - 42 * scale} H${cx + bw * 0.35} V${groundY} Z`} fill={ep.stone} stroke={colors.goldDim} strokeWidth="0.6" />
      {lv >= 2 ? (
        <>
          <Path d={`M${cx - 4} ${groundY - 50 * scale} L${cx} ${groundY - 58 * scale} L${cx + 5} ${groundY - 48 * scale} Z`} fill={colors.goldBright} />
          <Rect x={w * 0.12} y={groundY - 24 * scale} width={w * 0.08} height={w * 0.05} fill={colors.copperDim} opacity={0.6} />
          <Path
            d={`M${w * 0.72} ${groundY - 46 * scale} Q${w * 0.74} ${groundY - 56 * scale} ${w * 0.76} ${groundY - 42 * scale}`}
            stroke={colors.goldDim}
            strokeWidth="1.2"
            fill="none"
          />
        </>
      ) : null}
      <Ellipse cx={cx} cy={groundY - 6} rx={bw * 0.4} ry={8} fill={colors.ember} opacity={0.25} />
    </G>
  );
}

function ForgeLayers({ cx, groundY, lv, scale }: { cx: number; groundY: number; lv: number; scale: number }) {
  const bw = 54 * scale;
  return (
    <G opacity={lv === 0 ? 0.82 : 1}>
      {lv === 0 ? (
        <G>
          <Rect x={cx - bw * 0.35} y={groundY - 20 * scale} width={bw * 0.7} height={20 * scale} fill="#3A4A44" stroke={colors.line} strokeWidth="0.5" />
          <Circle cx={cx + bw * 0.25} cy={groundY - 24 * scale} r={5 * scale} fill={colors.copperDim} />
        </G>
      ) : (
        <G>
          <Rect x={cx - bw * 0.42} y={groundY - 34 * scale} width={bw * 0.84} height={34 * scale} fill="#3D4F4A" stroke={colors.line} strokeWidth="0.5" />
          <Path
            d={`M${cx - bw * 0.48} ${groundY - 36 * scale} L${cx} ${groundY - 50 * scale} L${cx + bw * 0.48} ${groundY - 36 * scale} Z`}
            fill="#4A5C57"
            stroke={colors.copperDim}
            strokeWidth="0.6"
          />
          {lv >= 2 ? (
            <>
              <Rect x={cx - bw * 0.1} y={groundY - 58 * scale} width={bw * 0.2} height={12 * scale} fill={ep.stoneDark} />
              <Circle cx={cx} cy={groundY - 30 * scale} r={9 * scale} fill={colors.ember} opacity="0.55" />
              <Path d={`M${cx - 3} ${groundY - 28 * scale} Q${cx} ${groundY - 38 * scale} ${cx + 3} ${groundY - 28 * scale}`} fill={colors.goldBright} />
              <Path
                d={`M${cx - 10 * scale} ${groundY - 52 * scale} Q${cx - 6 * scale} ${groundY - 66 * scale} ${cx - 2 * scale} ${groundY - 52 * scale}`}
                stroke={colors.mist}
                strokeWidth="1.4"
                fill="none"
                opacity={0.75}
              />
            </>
          ) : (
            <Circle cx={cx} cy={groundY - 26 * scale} r={7 * scale} fill={colors.ember} opacity="0.45" />
          )}
        </G>
      )}
    </G>
  );
}

function RempartsLayers({
  cx,
  groundY,
  lv,
  scale,
  w,
}: {
  cx: number;
  groundY: number;
  lv: number;
  scale: number;
  w: number;
}) {
  const seg = w * 0.22;
  const wallH = (18 + lv * 10) * scale;
  const cracks = lv === 0;
  return (
    <G>
      {[-1.2, -0.4, 0.4, 1.2].map((off, i) => (
        <G key={i}>
          <Rect
            x={cx + off * seg - seg * 0.4}
            y={groundY - wallH}
            width={seg * 0.78}
            height={wallH}
            fill={cracks && i % 2 === 0 ? ep.stoneDark : ep.stone}
            stroke={colors.line}
            strokeWidth="0.4"
            opacity={cracks ? 0.75 : 0.95}
          />
          {lv >= 2 && i % 2 === 0 ? (
            <Path
              d={`M${cx + off * seg} ${groundY - wallH - 14 * scale} L${cx + off * seg + 8 * scale} ${groundY - wallH} L${cx + off * seg - 8 * scale} ${groundY - wallH} Z`}
              fill={colors.copperDim}
            />
          ) : null}
          {cracks ? <Path d={`M${cx + off * seg} ${groundY - wallH * 0.6} v${wallH * 0.3}`} stroke={colors.mist} strokeWidth="1" opacity={0.5} /> : null}
        </G>
      ))}
      <Path d={`M${cx - w * 0.42} ${groundY} H${cx + w * 0.42}`} stroke={colors.goldDim} strokeWidth="1.2" opacity={0.4} />
    </G>
  );
}

function TrainingLayers({ cx, groundY, lv, scale, w }: { cx: number; groundY: number; lv: number; scale: number; w: number }) {
  const arenaW = Math.min(w * 0.55, 120 * scale);
  if (lv === 0) {
    return (
      <G>
        <Ellipse cx={cx} cy={groundY - 4} rx={arenaW * 0.35} ry={10} fill={ep.stoneDark} opacity={0.65} />
        <Path d={`M${cx - arenaW * 0.15} ${groundY - 2} H${cx + arenaW * 0.15}`} stroke={colors.muted} strokeWidth="0.8" opacity={0.5} />
      </G>
    );
  }
  return (
    <G>
      <Ellipse cx={cx} cy={groundY - 6} rx={arenaW * 0.5} ry={14} fill={ep.stone} opacity={0.85} stroke={colors.goldDim} strokeWidth="0.6" />
      <Path
        d={`M${cx - arenaW * 0.4} ${groundY - 8} A${arenaW * 0.4} ${arenaW * 0.22} 0 0 1 ${cx + arenaW * 0.4} ${groundY - 8}`}
        stroke={colors.lineBright}
        strokeWidth="0.8"
        fill="none"
        opacity={0.55}
      />
      {lv >= 1 ? (
        <G>
          <Rect x={cx + arenaW * 0.08} y={groundY - 38 * scale} width={8 * scale} height={30 * scale} fill={colors.copperDim} />
          <Circle cx={cx + arenaW * 0.12} cy={groundY - 42 * scale} r={10 * scale} fill="none" stroke={colors.gold} strokeWidth="1.2" />
          <Circle cx={cx + arenaW * 0.12} cy={groundY - 42 * scale} r={4 * scale} fill={colors.goldBright} opacity={0.7} />
        </G>
      ) : null}
      {lv >= 2 ? (
        <G>
          <Rect x={cx - arenaW * 0.35} y={groundY - 22 * scale} width={arenaW * 0.2} height={6 * scale} fill={ep.stoneDark} />
          <Path d={`M${cx - arenaW * 0.2} ${groundY - 32 * scale} V${groundY - 18 * scale}`} stroke={colors.emerald} strokeWidth="1.5" />
          <Rect x={cx - arenaW * 0.45} y={groundY - 48 * scale} width={arenaW * 0.9} height={8 * scale} fill={ep.stoneDark} opacity={0.8} />
        </G>
      ) : null}
    </G>
  );
}

const styles = StyleSheet.create({
  wrap: {
    overflow: 'hidden',
    backgroundColor: colors.bg,
  },
  spriteLayer: {
    position: 'absolute',
  },
});