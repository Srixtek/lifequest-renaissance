import React from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Circle, Defs, LinearGradient, Path, Rect, Stop } from 'react-native-svg';
import type { ClassId } from '../../domain/models/types';
import { heroSprite } from '../../data/content/kingdomAssets';
import { colors } from '../theme';
import { ep } from './eloriaPalette';
import { KenneySpriteImage } from './KenneySpriteImage';

type Props = { classId: ClassId; size?: number };

/** Portrait fiche héros — sprite classe Kenney dans médaillon (défaut 108dp). */
export function HeroPortraitArt({ classId, size = 108 }: Props) {
  const spriteBox = Math.round(size * 0.72);
  return (
    <View style={[styles.frame, { width: size, height: size, borderRadius: size * 0.14 }]}>
      <Svg width={size} height={size} viewBox="0 0 96 96" style={StyleSheet.absoluteFill}>
        <Defs>
          <LinearGradient id="portraitBg" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={colors.cardHighlight} />
            <Stop offset="1" stopColor={colors.forest} />
          </LinearGradient>
        </Defs>
        <Rect x="4" y="4" width="88" height="88" rx="12" fill="url(#portraitBg)" stroke={colors.goldDim} strokeWidth="1.2" />
      </Svg>
      <View style={styles.spriteCenter}>
        <KenneySpriteImage source={heroSprite(classId)} size={spriteBox} />
        <ClassAccentOverlay classId={classId} size={size} />
      </View>
    </View>
  );
}

function ClassAccentOverlay({ classId, size }: { classId: ClassId; size: number }) {
  const stroke = colors.goldDim;
  return (
    <Svg width={size} height={size} style={StyleSheet.absoluteFill} pointerEvents="none">
      {classId === 'rodeur' ? (
        <Path d={`M${size * 0.22} ${size * 0.2} Q${size * 0.5} ${size * 0.08} ${size * 0.78} ${size * 0.2}`} stroke={stroke} strokeWidth={1.2} fill="none" opacity={0.65} />
      ) : null}
      {classId === 'rodeur' ? (
        <Path d={`M${size * 0.72} ${size * 0.35} L${size * 0.86} ${size * 0.55} L${size * 0.68} ${size * 0.52} Z`} fill={colors.emerald} opacity={0.35} />
      ) : null}
      {classId === 'gardien' ? (
        <Rect x={size * 0.16} y={size * 0.38} width={size * 0.14} height={size * 0.22} rx={2} fill={colors.copper} opacity={0.45} stroke={stroke} strokeWidth={0.8} />
      ) : null}
      {classId === 'sage' ? (
        <Path d={`M${size * 0.78} ${size * 0.24} L${size * 0.82} ${size * 0.68} L${size * 0.74} ${size * 0.68} Z`} fill={ep.magic} opacity={0.5} />
      ) : null}
      {classId === 'sage' ? <Circle cx={size * 0.8} cy={size * 0.22} r={size * 0.04} fill={ep.magic} opacity={0.75} /> : null}
      {classId === 'artisan' ? (
        <Path d={`M${size * 0.2} ${size * 0.55} H${size * 0.35} V${size * 0.48} H${size * 0.2} Z M${size * 0.24} ${size * 0.42} H${size * 0.3} V${size * 0.48}`} fill={colors.copperDim} opacity={0.65} />
      ) : null}
    </Svg>
  );
}

const styles = StyleSheet.create({
  frame: {
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  spriteCenter: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
    paddingTop: 2,
    paddingBottom: 6,
  },
});