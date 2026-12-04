import React from 'react';
import { Image, type ImageSourcePropType, StyleSheet, View } from 'react-native';

type Props = {
  source: ImageSourcePropType;
  size: number;
};

/** Sprite bitmap préparé — rendu à la taille cible sans scale interne flou. */
export function KenneySpriteImage({ source, size }: Props) {
  return (
    <View style={[styles.frame, { width: size, height: size, borderRadius: size * 0.12 }]}>
      <Image
        source={source}
        style={{ width: size, height: size }}
        resizeMode="contain"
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