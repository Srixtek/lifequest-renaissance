import { Text, View } from 'react-native';
import { spacing, typography, useThemedStyles } from '../../theme';
import { useMasterpieceSemanticTokens } from '../semanticTokens';

type Props = {
  label: string;
  value: string;
  live?: boolean;
  testID?: string;
};

export function TrackerRecordCard({ label, value, live, testID }: Props) {
  const semantic = useMasterpieceSemanticTokens();
  const styles = useThemedStyles(() => ({
    row: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginTop: spacing.sm,
      paddingTop: spacing.sm,
      borderTopWidth: 1,
      borderTopColor: semantic.border.subtle,
    },
    label: { ...typography.caption, color: semantic.text.secondary },
    value: { ...typography.subtitle, color: semantic.accent.reward, fontWeight: '800' },
    live: { ...typography.caption, color: semantic.feedback.success, marginLeft: 4 },
  }));

  return (
    <View style={styles.row} testID={testID}>
      <Text style={styles.label}>{label}</Text>
      <View style={{ flexDirection: 'row', alignItems: 'baseline', flexWrap: 'wrap' }}>
        <Text style={styles.value}>{value}</Text>
        {live ? <Text style={styles.live}>· en cours</Text> : null}
      </View>
    </View>
  );
}