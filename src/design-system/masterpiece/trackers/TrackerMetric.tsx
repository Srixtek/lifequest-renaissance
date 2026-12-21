import { Text, View } from 'react-native';
import { spacing, typography, useThemedStyles } from '../../theme';
import { useMasterpieceSemanticTokens } from '../semanticTokens';

type Props = {
  label: string;
  value: string;
  hint?: string;
  testID?: string;
};

export function TrackerMetric({ label, value, hint, testID }: Props) {
  const semantic = useMasterpieceSemanticTokens();
  const styles = useThemedStyles(() => ({
    box: {
      flex: 1,
      minWidth: 88,
      paddingVertical: spacing.sm,
      paddingHorizontal: spacing.sm,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: semantic.border.subtle,
      backgroundColor: semantic.surface.inset,
    },
    label: { ...typography.caption, color: semantic.text.secondary, fontSize: 10 },
    value: {
      ...typography.subtitle,
      color: semantic.text.primary,
      fontWeight: '800',
      marginTop: 4,
      fontVariant: ['tabular-nums'],
    },
    hint: { ...typography.caption, color: semantic.text.secondary, marginTop: 2, fontSize: 10 },
  }));

  return (
    <View style={styles.box} testID={testID}>
      <Text style={styles.label} numberOfLines={2} adjustsFontSizeToFit minimumFontScale={0.8}>
        {label}
      </Text>
      <Text style={styles.value} numberOfLines={2} adjustsFontSizeToFit minimumFontScale={0.72}>
        {value}
      </Text>
      {hint ? (
        <Text style={styles.hint} numberOfLines={2}>
          {hint}
        </Text>
      ) : null}
    </View>
  );
}