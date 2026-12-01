import { StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button } from './ui';
import { TabWalletTitleBar } from './ux/TabWalletTitleBar';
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
      paddingTop: Math.max(insets.top, 2),
      paddingBottom: 4,
      paddingHorizontal: spacing.sm,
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
    title: { ...typography.subtitle, color: colors.ink, marginTop: 0, flexShrink: 1, fontSize: 16, lineHeight: 20 },
  }));

  const heading = symbol ? `${symbol} ${title}` : title;

  return (
    <View style={styles.wrap} accessibilityRole="header">
      <View style={styles.row}>
        <Button label="← Habitudes" variant="secondary" compact onPress={onBack} />
        <Button label="Paramètres" variant="ghost" compact onPress={onSettings} />
      </View>
      <TabWalletTitleBar title={heading} />
    </View>
  );
}