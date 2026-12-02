import React from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import type { ClassId } from '../../domain/models/types';
import { heroSprite } from '../../data/content/kingdomAssets';
import { colors } from '../theme';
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
        <KenneySpriteImage source={heroSprite(classId)} size={spriteBox} scale={4.75} />
      </View>
    </View>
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