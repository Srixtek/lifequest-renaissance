import { StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button } from './ui';
import { spacing, typography, useThemedStyles } from './theme';

export function CategoryHeader({
  title,
  symbol,
  onBack,
  onSettings,
}: {
  title: string;
  symbol?: string;
  onBack: () => void;
  onSettings: () => void;
}) {
  const insets = useSafeAreaInsets();
  const styles = useThemedStyles((colors) => ({
    wrap: {
      paddingTop: Math.max(insets.top, spacing.xs),
      paddingBottom: spacing.xs,
      paddingHorizontal: spacing.md,
      maxWidth: 360,
      width: '100%',
      alignSelf: 'center',
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: colors.line,
      backgroundColor: colors.bg,
    },
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: spacing.xs,
    },
    title: { ...typography.subtitle, color: colors.ink, marginTop: 2, flexShrink: 1, fontSize: 18 },
  }));

  const heading = symbol ? `${symbol} ${title}` : title;

  return (
    <View style={styles.wrap} accessibilityRole="header">
      <View style={styles.row}>
        <Button label="← Habitudes" variant="secondary" compact onPress={onBack} />
        <Button label="Paramètres" variant="ghost" compact onPress={onSettings} />
      </View>
      <Text style={styles.title} numberOfLines={2}>
        {heading}
      </Text>
    </View>
  );
}