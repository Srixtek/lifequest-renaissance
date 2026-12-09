import { Pressable, Text, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { ChevronRight } from 'lucide-react-native';
import { spacing, typography, useThemedStyles } from '../theme';
import { HabitCategoryIcon } from '../HabitCategoryIcon';
import type { HabitCategoryDef } from '../../data/content/habitCategories';
import type { HabitCategoryId } from '../../domain/models/types';
import { MasterpieceCard } from './MasterpieceCard';

type Props = {
  categories: readonly HabitCategoryDef[];
  goalsByCategory: Record<string, { length: number } | unknown[]>;
  activeCountLabel: (n: number) => string;
  onSelect: (categoryId: HabitCategoryId) => void;
};

export function MasterpieceHabitsHub({ categories, goalsByCategory, activeCountLabel, onSelect }: Props) {
  const styles = useThemedStyles((colors) => ({
    grid: { gap: spacing.sm },
    tile: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
      paddingVertical: spacing.xs,
    },
    name: { ...typography.subtitle, color: colors.ink, flex: 1, fontWeight: '700' },
    count: { ...typography.caption, color: colors.muted },
    chevron: { opacity: 0.6 },
  }));

  return (
    <View style={styles.grid} testID="habit-hub-root">
      {categories.map((c, idx) => {
        const list = goalsByCategory[c.id];
        const count = Array.isArray(list) ? list.length : 0;
        return (
          <Animated.View
            key={c.id}
            testID={`habit-hub-${c.id}`}
            accessibilityLabel={`${c.label}, ${activeCountLabel(count)}`}
            entering={FadeInDown.delay(idx * 40).duration(280)}
          >
            <MasterpieceCard enteringDelayMs={0} style={{ marginBottom: 0 }}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`${c.label}, ${activeCountLabel(count)}`}
                onPress={() => onSelect(c.id)}
                style={({ pressed }) => [styles.tile, pressed && { opacity: 0.88 }]}
              >
                <HabitCategoryIcon categoryId={c.id} size={32} color={c.color} />
                <View style={{ flex: 1 }}>
                  <Text style={[styles.name, { color: c.color }]} numberOfLines={1}>
                    {c.label}
                  </Text>
                  <Text style={styles.count}>{activeCountLabel(count)}</Text>
                </View>
                <ChevronRight size={20} color={c.color} style={styles.chevron} />
              </Pressable>
            </MasterpieceCard>
          </Animated.View>
        );
      })}
    </View>
  );
}