import { View } from 'react-native';
import { spacing } from '../../theme';
import { TrackerMetric } from './TrackerMetric';

export type TrackerMetricItem = {
  id: string;
  label: string;
  value: string;
  hint?: string;
};

type Props = {
  metrics: TrackerMetricItem[];
  testID?: string;
};

export function TrackerProgressSummary({ metrics, testID }: Props) {
  return (
    <View
      testID={testID}
      style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginTop: spacing.sm }}
    >
      {metrics.map((m) => (
        <TrackerMetric key={m.id} testID={`${testID}-${m.id}`} label={m.label} value={m.value} hint={m.hint} />
      ))}
    </View>
  );
}