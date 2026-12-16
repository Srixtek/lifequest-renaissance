import { View } from 'react-native';
import Svg, { Polyline } from 'react-native-svg';
import { useColors } from '../theme';

type Props = {
  values: number[];
  width?: number;
  height?: number;
};

/** Mini courbe SVG pour historique étoiles / points (M5). */
export function MasterpiecePointsSparkline({ values, width = 220, height = 48 }: Props) {
  const colors = useColors();
  if (values.length < 2) return <View style={{ width, height }} />;

  const max = Math.max(...values, 1);
  const min = Math.min(...values, 0);
  const span = max - min || 1;
  const step = width / (values.length - 1);
  const points = values
    .map((v, i) => {
      const x = i * step;
      const y = height - ((v - min) / span) * (height - 8) - 4;
      return `${x},${y}`;
    })
    .join(' ');

  return (
    <Svg width={width} height={height}>
      <Polyline
        points={points}
        fill="none"
        stroke={colors.goldBright}
        strokeWidth={2.5}
        strokeLinejoin="round"
        strokeLinecap="round"
      />
    </Svg>
  );
}