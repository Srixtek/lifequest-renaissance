import { Pressable, Text, View } from 'react-native';
import { spacing, typography, useThemedStyles } from '../../theme';
import { useMasterpieceSemanticTokens } from '../semanticTokens';

type Props = {
  title: string;
  onPrevious: () => void;
  onNext: () => void;
  onToday?: () => void;
  todayLabel?: string;
  testID?: string;
};

export function CalendarNavigation({
  title,
  onPrevious,
  onNext,
  onToday,
  todayLabel = "Aujourd'hui",
  testID,
}: Props) {
  const semantic = useMasterpieceSemanticTokens();
  const styles = useThemedStyles(() => ({
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginVertical: spacing.sm,
      gap: spacing.xs,
    },
    navBtn: {
      minWidth: 40,
      paddingVertical: spacing.xs,
      paddingHorizontal: spacing.sm,
      alignItems: 'center',
    },
    navTxt: {
      ...typography.subtitle,
      color: semantic.accent.interactive,
      fontWeight: '800',
    },
    title: {
      ...typography.subtitle,
      color: semantic.text.primary,
      fontWeight: '800',
      flex: 1,
      textAlign: 'center',
    },
    today: {
      ...typography.caption,
      color: semantic.accent.interactive,
      fontWeight: '700',
    },
  }));

  return (
    <View style={styles.row} testID={testID}>
      <Pressable accessibilityRole="button" accessibilityLabel="Période précédente" onPress={onPrevious} style={styles.navBtn}>
        <Text style={styles.navTxt}>‹</Text>
      </Pressable>
      <Text style={styles.title} numberOfLines={1}>
        {title}
      </Text>
      <Pressable accessibilityRole="button" accessibilityLabel="Période suivante" onPress={onNext} style={styles.navBtn}>
        <Text style={styles.navTxt}>›</Text>
      </Pressable>
      {onToday ? (
        <Pressable accessibilityRole="button" onPress={onToday} hitSlop={8}>
          <Text style={styles.today}>{todayLabel}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}