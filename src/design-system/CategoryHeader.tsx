import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { TabWalletTitleBar } from './ux/TabWalletTitleBar';
import { spacing, typography, useColors, useThemedStyles } from './theme';
import type { HabitCategoryId } from '../domain/models/types';
import { HabitCategoryIcon } from './HabitCategoryIcon';
import { GameIcon } from './GameIcon';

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
  const palette = useColors();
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
    navCluster: { flexDirection: 'row', alignItems: 'center', gap: 2, flexShrink: 0 },
    iconBtn: {
      minWidth: 48,
      minHeight: 48,
      alignItems: 'center',
      justifyContent: 'center',
    },
    titleRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs, flexShrink: 1, minWidth: 0 },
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
    ) : symbol ? (
      <Text style={styles.title} numberOfLines={1}>
        {`${symbol} ${title}`}
      </Text>
    ) : (
      <Text style={styles.title} numberOfLines={1}>
        {title}
      </Text>
    );

  const leading = (
    <View style={styles.navCluster}>
      <Pressable
        onPress={onBack}
        accessibilityRole="button"
        accessibilityLabel="Retour aux habitudes"
        style={styles.iconBtn}
        hitSlop={8}
      >
        <GameIcon id="nav_back" size={22} color={palette.ink} accessibilityLabel="" />
      </Pressable>
      <Pressable
        onPress={onSettings}
        accessibilityRole="button"
        accessibilityLabel="Paramètres de la catégorie"
        style={styles.iconBtn}
        hitSlop={8}
      >
        <GameIcon id="nav_settings" size={22} color={palette.ink} accessibilityLabel="" />
      </Pressable>
    </View>
  );

  return (
    <View style={styles.wrap}>
      <TabWalletTitleBar title={titleLeading} leading={leading} />
    </View>
  );
}