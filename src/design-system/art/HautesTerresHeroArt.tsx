import React from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Circle, Defs, LinearGradient, Path, Rect, Stop } from 'react-native-svg';

const STARS: [number, number, number][] = [
  [28, 14, 1.2],
  [54, 22, 1],
  [88, 11, 1.4],
  [120, 19, 1],
  [156, 8, 1.3],
  [198, 24, 1],
  [244, 16, 1.2],
  [268, 28, 1],
  [42, 34, 1],
  [175, 32, 1.1],
  [310, 12, 1.3],
  [335, 26, 1],
];

/** Paysage nocturne Les Hautes Terres — SVG statique (graine fixe), décoratif uniquement. */
export function HautesTerresHeroArt({ height = 170 }: { height?: number }) {
  return (
    <View
      style={[styles.wrap, { height }]}
      testID="lifestyle-camp-hero-art"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      <Svg width="100%" height={height} viewBox="0 0 360 170" preserveAspectRatio="xMidYMid slice">
        <Defs>
          <LinearGradient id="ht-sky" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor="#0a1a21" />
            <Stop offset="0.33" stopColor="#254450" />
            <Stop offset="0.68" stopColor="#cf9975" />
            <Stop offset="1" stopColor="#102e35" />
          </LinearGradient>
          <LinearGradient id="ht-moon-glow" x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor="#ffde9a" stopOpacity="0.55" />
            <Stop offset="1" stopColor="#ffce8c" stopOpacity="0" />
          </LinearGradient>
          <LinearGradient id="ht-vignette-b" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor="#09181e" stopOpacity="0" />
            <Stop offset="0.62" stopColor="#09181e" stopOpacity="0.28" />
            <Stop offset="1" stopColor="#09181e" stopOpacity="0.88" />
          </LinearGradient>
          <LinearGradient id="ht-vignette-r" x1="1" y1="0" x2="0" y2="0">
            <Stop offset="0" stopColor="#09181e" stopOpacity="0.48" />
            <Stop offset="0.45" stopColor="#09181e" stopOpacity="0.18" />
            <Stop offset="1" stopColor="#09181e" stopOpacity="0" />
          </LinearGradient>
        </Defs>
        <Rect x="0" y="0" width="360" height="170" fill="url(#ht-sky)" />
        <Circle cx="248" cy="52" r="78" fill="url(#ht-moon-glow)" />
        <Circle cx="248" cy="52" r="27" fill="#ffe2ad" />
        {STARS.map(([x, y, w], i) => (
          <Rect key={i} x={x} y={y} width={w} height={1} fill="#ffffffcc" />
        ))}
        <Path
          d="M0 170 L0 108 Q45 95 90 102 T180 98 T270 104 T360 112 L360 170 Z"
          fill="#626b69"
        />
        <Path
          d="M0 170 L0 118 Q50 108 120 115 T240 110 T360 120 L360 170 Z"
          fill="#354e53"
        />
        <Path
          d="M0 170 L0 128 Q60 122 150 130 T280 125 T360 132 L360 170 Z"
          fill="#1a3940"
        />
        <Path
          d="M0 170 L0 138 Q80 132 180 140 T360 138 L360 170 Z"
          fill="#0b252e"
        />
        {/* forteresse */}
        <Rect x="248" y="98" width="9" height="42" fill="#112930" />
        <Rect x="258" y="82" width="12" height="58" fill="#112930" />
        <Rect x="272" y="93" width="8" height="47" fill="#112930" />
        <Rect x="282" y="87" width="7" height="53" fill="#112930" />
        <Rect x="291" y="103" width="6" height="37" fill="#112930" />
        <Path d="M246 98 L252.5 82 L259 98 Z" fill="#112930" />
        <Path d="M258 82 L264 74 L270 82 Z" fill="#112930" />
        <Rect x="265" y="58" width="1" height="17" fill="#112930" />
        <Rect x="266" y="58" width="9" height="4" fill="#f6d395" />
        <Rect x="251" y="101" width="2" height="4" fill="#f6d395" />
        {/* sapins (échantillon fixe) */}
        {[
          [18, 155, 14],
          [34, 152, 18],
          [52, 158, 12],
          [78, 150, 20],
          [112, 156, 15],
          [145, 153, 17],
          [188, 157, 13],
          [220, 151, 19],
          [305, 154, 16],
          [328, 159, 11],
        ].map(([x, base, h], i) => (
          <Path
            key={`tree-${i}`}
            d={`M${x} ${base} L${x - h * 0.35} ${base - h * 0.55} L${x + h * 0.35} ${base - h * 0.55} Z M${x} ${base - h * 0.35} L${x - h * 0.28} ${base - h * 0.75} L${x + h * 0.28} ${base - h * 0.75} Z`}
            fill="#09181e"
          />
        ))}
        <Rect x="0" y="0" width="360" height="170" fill="url(#ht-vignette-b)" />
        <Rect x="0" y="0" width="360" height="170" fill="url(#ht-vignette-r)" />
      </Svg>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    ...StyleSheet.absoluteFill,
    overflow: 'hidden',
  },
});