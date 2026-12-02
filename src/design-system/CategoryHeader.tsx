import { StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button } from './ui';
import { TabWalletTitleBar } from './ux/TabWalletTitleBar';
import { spacing, typography, useThemedStyles } from './theme';
import type { HabitCategoryId } from '../domain/models/types';
import { HabitCategoryIcon } from './HabitCategoryIcon';

export function CategoryHeader({
  title,
  symbol,
  categoryId,
  onBack,
  onSettings,
}: {
  title: string;
  symbol?: string;
  categoryId?: HabitCategoryId;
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
    titleRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs, flexShrink: 1 },
    title: { ...typography.subtitle, color: colors.ink, marginTop: 0, flexShrink: 1, fontSize: 16, lineHeight: 20 },
  }));

  const titleLeading =
    categoryId != null ? (
      <View style={styles.titleRow}>
        <HabitCategoryIcon categoryId={categoryId} size={20} />
        <Text style={styles.title} numberOfLines={1}>
          {title}
        </Text>
      </View>
    ) : (
      symbol ? `${symbol} ${title}` : title
    );

  return (
    <View style={styles.wrap} accessibilityRole="header">
      <View style={styles.row}>
        <Button label="‹ Habitudes" variant="secondary" compact onPress={onBack} />
        <Button label="Paramètres" variant="ghost" compact onPress={onSettings} />
      </View>
      <TabWalletTitleBar title={titleLeading} />
    </View>
  );
}