import { View } from 'react-native';
import Svg, { Rect } from 'react-native-svg';

const EMPTY = '#425458';

type Props = {
  values: number[];
  color: string;
  width?: number;
  height?: number;
  testID?: string;
};

/** Mini barres Lun→Dim — hauteurs normalisées par ligne (données réelles). */
export function HabitWeekSparkline({
  values,
  color,
  width = 84,
  height = 32,
  testID = 'habit-week-sparkline',
}: Props) {
  const bars = values.length === 7 ? values : [...values].slice(-7);
  while (bars.length < 7) bars.unshift(0);
  const max = Math.max(1, ...bars);
  const barW = 8;
  const gap = 4;

  return (
    <View testID={testID} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Svg width={width} height={height} viewBox={`0 0 ${width} ${height}`}>
        {bars.map((v, j) => {
          const h = Math.max(2, (28 * v) / max);
          const x = j * (barW + gap) + 1;
          const y = 31 - h;
          return (
            <Rect
              key={j}
              x={x}
              y={y}
              width={barW}
              height={h}
              rx={2}
              fill={v > 0 ? color : EMPTY}
            />
          );
        })}
      </Svg>
    </View>
  );
}