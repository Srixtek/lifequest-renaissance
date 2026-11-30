import React from 'react';
import { Image, type ImageSourcePropType, StyleSheet, View } from 'react-native';

type Props = {
  source: ImageSourcePropType;
  size: number;
  /** upscale facteur pour sprites 16×16 */
  scale?: number;
};

/** Sprite Kenney pixel art — upscale net sans flou excessif. */
export function KenneySpriteImage({ source, size, scale = 4 }: Props) {
  const inner = size / scale;
  return (
    <View style={[styles.frame, { width: size, height: size, borderRadius: size * 0.12 }]}>
      <Image
        source={source}
        style={{ width: inner, height: inner, transform: [{ scaleX: scale }, { scaleY: scale }] }}
        resizeMode="center"
        accessibilityIgnoresInvertColors
      />
    </View>
  );
}

const styles = StyleSheet.create({
  frame: {
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
});