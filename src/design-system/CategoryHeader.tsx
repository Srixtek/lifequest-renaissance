import { Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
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
  const { width } = useWindowDimensions();
  const narrow = width <= 320;
  const titleFontSize = narrow ? 14 : 16;
  const titleLineHeight = narrow ? 18 : 20;
  const palette = useColors();
  const styles = useThemedStyles((colors) => ({
    wrap: {
      paddingTop: Math.max(insets.top, 2),
      paddingBottom: 4,
      paddingHorizontal: spacing.sm,
      width: '100%',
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
    title: {
      ...typography.subtitle,
      color: colors.ink,
      marginTop: 0,
      flexShrink: 1,
      fontSize: titleFontSize,
      lineHeight: titleLineHeight,
    },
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