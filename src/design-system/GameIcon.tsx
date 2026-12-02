import React, { useMemo } from 'react';
import { View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import type { EloriaIconId } from './gameIconRegistry';
import { ELORIA_ICON_REGISTRY } from './gameIconRegistry';
import { GAME_ICON_SVG_DATA } from './gameIconSvgData';
import { useColors } from './theme';

type Props = {
  id: EloriaIconId;
  size?: number;
  color?: string;
  accessibilityLabel?: string;
};

const svgById = new Map(GAME_ICON_SVG_DATA.map((e) => [e.id, e]));

export function GameIcon({ id, size = 28, color, accessibilityLabel }: Props) {
  const colors = useColors();
  const fill = color ?? colors.ink;
  const entry = ELORIA_ICON_REGISTRY[id];

  const gameSvg = useMemo(() => {
    if (entry.source !== 'game') return null;
    return svgById.get(entry.assetId) ?? null;
  }, [entry, id]);

  if (entry.source === 'lucide') {
    const Lucide = entry.icon;
    return (
      <View
        accessibilityLabel={accessibilityLabel}
        accessibilityRole="image"
        style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}
      >
        <Lucide size={size * 0.92} color={fill} strokeWidth={2.2} />
      </View>
    );
  }

  if (!gameSvg) return null;
  const [,, vbW, vbH] = gameSvg.vb.split(/\s+/).map(Number);

  return (
    <View
      accessibilityLabel={accessibilityLabel}
      accessibilityRole="image"
      style={{ width: size, height: size }}
    >
      <Svg width={size} height={size} viewBox={`0 0 ${vbW || 512} ${vbH || 512}`}>
        {gameSvg.paths.map((d, i) => (
          <Path key={`${id}-${i}`} d={d} fill={fill} />
        ))}
      </Svg>
    </View>
  );
}