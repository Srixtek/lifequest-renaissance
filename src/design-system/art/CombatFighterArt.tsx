import React, { useEffect, useRef } from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';
import Svg, { Circle, Ellipse, Path } from 'react-native-svg';
import type { EnemyId } from '../../data/content/kingdom';
import type { ClassId } from '../../domain/models/types';
import { enemySprite, heroSprite } from '../../data/content/kingdomAssets';
import { colors } from '../theme';
import { ep } from './eloriaPalette';
import { useReduceMotion } from '../useReduceMotion';
import { useFeedbackPrefsStore } from '../../state/feedbackPrefsStore';
import { KenneySpriteImage } from './KenneySpriteImage';

type Props = {
  kind: 'hero' | 'enemy';
  classId?: ClassId;
  enemyId?: EnemyId;
  size?: number;
  pulse?: boolean;
};

function isBossEnemy(enemyId?: EnemyId): boolean {
  if (!enemyId) return false;
  return enemyId.includes('sovereign') || enemyId.includes('boss') || enemyId.endsWith('_10');
}

function bossVariantIndex(enemyId: string): number {
  let h = 0;
  for (let i = 0; i < enemyId.length; i += 1) h = (h * 31 + enemyId.charCodeAt(i)) >>> 0;
  return h % 3;
}

/** Combattants combat — sprites Kenney + ombre au sol, variantes boss légères. */
export function CombatFighterArt({ kind, classId, enemyId, size = 72, pulse }: Props) {
  const reduce = useReduceMotion();
  const visualFxEnabled = useFeedbackPrefsStore((s) => s.visualFxEnabled);
  const bob = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (reduce || !visualFxEnabled || !pulse) {
      bob.setValue(0);
      return;
    }
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(bob, { toValue: 1, duration: 1400, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
        Animated.timing(bob, { toValue: 0, duration: 1400, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [bob, pulse, reduce, visualFxEnabled]);

  const translateY = bob.interpolate({ inputRange: [0, 1], outputRange: [0, -3] });
  const source =
    kind === 'hero' && classId ? heroSprite(classId) : kind === 'enemy' && enemyId ? enemySprite(enemyId) : null;
  const boss = kind === 'enemy' && isBossEnemy(enemyId);
  const variant = enemyId ? bossVariantIndex(enemyId) : 0;
  const scale = boss ? 1.18 : 1;
  const spriteSize = size * 0.94 * scale;

  return (
    <Animated.View style={[styles.wrap, { width: size, height: size + 8, transform: [{ translateY }] }]}>
      <Svg width={size} height={14} style={styles.shadow} pointerEvents="none">
        <Ellipse cx={size / 2} cy={8} rx={size * 0.34} ry={6} fill="#000" opacity={0.38} />
      </Svg>
      {source ? (
        <View style={{ width: spriteSize, height: spriteSize }}>
          <KenneySpriteImage source={source} size={spriteSize} />
          {boss ? <BossVariantOverlay size={spriteSize} variant={variant} /> : null}
        </View>
      ) : (
        <View style={[styles.fallback, { width: size * 0.8, height: size * 0.8, borderRadius: size * 0.2 }]} />
      )}
    </Animated.View>
  );
}

function BossVariantOverlay({ size, variant }: { size: number; variant: number }) {
  const ringColors = [colors.goldBright, colors.ember, ep.magic];
  const accent = ringColors[variant] ?? colors.goldBright;
  return (
    <Svg width={size} height={size} style={StyleSheet.absoluteFill} pointerEvents="none">
      <Circle cx={size / 2} cy={size / 2} r={size * 0.44} fill="none" stroke={accent} strokeWidth={1.4} opacity={0.55} />
      {variant === 1 ? (
        <Path d={`M${size * 0.3} ${size * 0.2} L${size * 0.5} ${size * 0.08} L${size * 0.7} ${size * 0.2}`} fill={accent} opacity={0.35} />
      ) : null}
      {variant === 2 ? (
        <>
          <Circle cx={size * 0.28} cy={size * 0.32} r={size * 0.06} fill={accent} opacity={0.65} />
          <Circle cx={size * 0.72} cy={size * 0.32} r={size * 0.06} fill={accent} opacity={0.65} />
        </>
      ) : null}
    </Svg>
  );
}

const styles = StyleSheet.create({
  wrap: {
    alignItems: 'center',
    justifyContent: 'flex-end',
  },
  shadow: {
    position: 'absolute',
    bottom: 0,
    left: 0,
  },
  fallback: {
    backgroundColor: colors.mist,
    opacity: 0.5,
  },
});