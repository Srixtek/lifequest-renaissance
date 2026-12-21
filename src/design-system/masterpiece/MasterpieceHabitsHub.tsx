import { Pressable, Text, View } from 'react-native';
import { ChevronRight } from 'lucide-react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { spacing, typography, useThemedStyles } from '../theme';
import { HabitCategoryIcon } from '../HabitCategoryIcon';
import type { HabitCategoryDef } from '../../data/content/habitCategories';
import type { HabitCategoryId } from '../../domain/models/types';
import { MasterpieceCard } from './MasterpieceCard';
import { MasterpieceProgressStrip } from './atelier/MasterpieceProgressStrip';
import { atelierKpiValueStyle } from './atelier/atelierTypography';
import { useMasterpieceSemanticTokens } from './semanticTokens';
import { useNarrowGridCellWidth } from './useNarrowGridCellWidth';

type Props = {
  categories: readonly HabitCategoryDef[];
  goalsByCategory: Record<string, { length: number } | unknown[]>;
  activeCountLabel: (n: number) => string;
  onSelect: (categoryId: HabitCategoryId) => void;
  categoryProgress?: Partial<Record<HabitCategoryId, { done: number; total: number }>>;
  categoryWeekSuccess?: Partial<Record<HabitCategoryId, { done: number; target: number }>>;
};

export function MasterpieceHabitsHub({
  categories,
  goalsByCategory,
  activeCountLabel,
  onSelect,
  categoryProgress,
  categoryWeekSuccess,
}: Props) {
  const semantic = useMasterpieceSemanticTokens();
  const cellWidth = useNarrowGridCellWidth('48%');
  const styles = useThemedStyles(() => ({
    grid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
    cell: { width: cellWidth },
    title: { ...typography.body, fontWeight: '700', color: semantic.text.primary },
    sub: { ...typography.caption, color: semantic.text.secondary, marginTop: 2 },
    row: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  }));

  return (
    <View style={styles.grid} testID="habit-hub-root">
      {categories.map((c, idx) => {
        const list = goalsByCategory[c.id];
        const count = Array.isArray(list) ? list.length : 0;
        const prog = categoryProgress?.[c.id];
        const week = categoryWeekSuccess?.[c.id];
        const ratio =
          week && week.target > 0
            ? Math.min(1, week.done / week.target)
            : prog && prog.total > 0
              ? Math.min(1, prog.done / prog.total)
              : count > 0
                ? 0.15
                : 0;
        const subtitle =
          week && week.target > 0
            ? `Semaine ${week.done}/${week.target} j · ${prog && prog.total > 0 ? `${prog.done}/${prog.total} auj.` : activeCountLabel(count)}`
            : prog && prog.total > 0
              ? `${prog.done}/${prog.total} renseigné(s) aujourd’hui`
              : activeCountLabel(count);
        return (
          <Animated.View key={c.id} entering={FadeInDown.delay(idx * 35).duration(280)} style={styles.cell}>
            <MasterpieceCard accentBorderColor={c.color} style={{ marginBottom: 0 }}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`${c.label}, ${subtitle}`}
                testID={`habit-hub-${c.id}`}
                onPress={() => onSelect(c.id)}
                style={({ pressed }) => [pressed && { opacity: 0.92, transform: [{ scale: 0.98 }] }]}
              >
                <View style={styles.row}>
                  <HabitCategoryIcon categoryId={c.id} size={28} color={c.color} />
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.title, { color: c.color }]} numberOfLines={1}>
                      {c.label}
                    </Text>
                    <Text style={styles.sub} numberOfLines={2}>
                      {subtitle}
                    </Text>
                    <Text style={[atelierKpiValueStyle(c.color), { fontSize: 20, marginTop: 4 }]}>
                      {count}
                    </Text>
                    <MasterpieceProgressStrip progress={ratio} color={c.color} testID={`habit-hub-progress-${c.id}`} />
                  </View>
                  <ChevronRight size={18} color={semantic.text.secondary} />
                </View>
              </Pressable>
            </MasterpieceCard>
          </Animated.View>
        );
      })}
    </View>
  );
}