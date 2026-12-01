import React, { useEffect, useRef } from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';
import type { EnemyId } from '../../data/content/kingdom';
import type { ClassId } from '../../domain/models/types';
import { enemySprite, heroSprite } from '../../data/content/kingdomAssets';
import { colors } from '../theme';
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

/** Combattants combat — sprites Kenney CC0 (pixel art) avec bob léger. */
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

  return (
    <Animated.View style={[styles.wrap, { width: size, height: size, transform: [{ translateY }] }]}>
      {source ? (
        <KenneySpriteImage source={source} size={size * 0.92} scale={4.2} />
      ) : (
        <View style={[styles.fallback, { width: size * 0.8, height: size * 0.8, borderRadius: size * 0.2 }]} />
      )}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    alignItems: 'center',
    justifyContent: 'flex-end',
  },
  fallback: {
    backgroundColor: colors.mist,
    opacity: 0.5,
  },
});