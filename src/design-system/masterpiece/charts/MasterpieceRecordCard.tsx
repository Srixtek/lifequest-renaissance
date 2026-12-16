import { Text, View } from 'react-native';
import { Body } from '../../ui';
import { spacing, useThemedStyles } from '../../theme';
import { useMasterpieceSemanticTokens } from '../semanticTokens';

export function MasterpieceRecordCard({
  label,
  value,
  scope,
  unit,
}: {
  label: string;
  value: string;
  scope?: string;
  unit?: string;
}) {
  const semantic = useMasterpieceSemanticTokens();
  const styles = useThemedStyles(() => ({
    card: {
      padding: spacing.sm,
      borderRadius: 10,
      borderWidth: 1,
      borderColor: semantic.border.subtle,
      backgroundColor: semantic.surface.elevated,
      minWidth: '46%',
      flexGrow: 1,
    },
    label: { color: semantic.text.secondary, fontSize: 11, fontWeight: '600' },
    value: { color: semantic.text.primary, fontWeight: '800', fontSize: 16, marginTop: 4 },
    meta: { color: semantic.text.secondary, fontSize: 10, marginTop: 2 },
  }));
  return (
    <View style={styles.card} accessibilityRole="summary" accessibilityLabel={`${label}, ${value}`}>
      <Text style={styles.label}>{label}</Text>
      <Text style={styles.value}>{value}</Text>
      {scope || unit ? (
        <Body muted>
          {[scope, unit].filter(Boolean).join(' · ')}
        </Body>
      ) : null}
    </View>
  );
}