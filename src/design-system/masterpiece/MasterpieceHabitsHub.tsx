import { View } from 'react-native';
import { spacing, useThemedStyles } from '../theme';
import { HabitCategoryIcon } from '../HabitCategoryIcon';
import type { HabitCategoryDef } from '../../data/content/habitCategories';
import type { HabitCategoryId } from '../../domain/models/types';
import { MasterpieceListRow } from './MasterpieceListRow';

type Props = {
  categories: readonly HabitCategoryDef[];
  goalsByCategory: Record<string, { length: number } | unknown[]>;
  activeCountLabel: (n: number) => string;
  onSelect: (categoryId: HabitCategoryId) => void;
};

export function MasterpieceHabitsHub({ categories, goalsByCategory, activeCountLabel, onSelect }: Props) {
  const styles = useThemedStyles(() => ({
    grid: { gap: spacing.sm },
  }));

  return (
    <View style={styles.grid} testID="habit-hub-root">
      {categories.map((c, idx) => {
        const list = goalsByCategory[c.id];
        const count = Array.isArray(list) ? list.length : 0;
        const subtitle = activeCountLabel(count);
        return (
          <MasterpieceListRow
            key={c.id}
            testID={`habit-hub-${c.id}`}
            accessibilityLabel={`${c.label}, ${subtitle}`}
            title={c.label}
            subtitle={subtitle}
            accentColor={c.color}
            enteringDelayMs={idx * 40}
            leading={<HabitCategoryIcon categoryId={c.id} size={32} color={c.color} />}
            onPress={() => onSelect(c.id)}
          />
        );
      })}
    </View>
  );
}