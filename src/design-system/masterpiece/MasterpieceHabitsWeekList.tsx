import { Platform, Pressable, Text, View } from 'react-native';
import { ChevronRight } from 'lucide-react-native';
import { HABIT_CATEGORY_BY_ID } from '../../data/content/habitCategories';
import type { HabitCategoryId } from '../../domain/models/types';
import type { HabitsWeekOverview } from '../../domain/services/habitsWeekAggregateService';
import { HabitCategoryIcon } from '../HabitCategoryIcon';
import { spacing, typography, useThemedStyles } from '../theme';
import { useMasterpieceSemanticTokens } from './semanticTokens';
import { mixToward } from './nocturne/hautesTerresSemantic';
import { MasterpieceMetricTile } from './MasterpieceMetricTile';
import { HabitWeekSparkline } from './charts/HabitWeekSparkline';
import { masterpieceElevationForDa } from './tokens';
import { useMasterpieceDaVariant } from './da/MasterpieceDaContext';

type Props = {
  overview: HabitsWeekOverview;
  onSelect: (categoryId: HabitCategoryId) => void;
  /** Titre écran déjà dans TabWalletTitleBar (pilote nocturne). */
  showScreenTitle?: boolean;
};

export function MasterpieceHabitsWeekList({ overview, onSelect, showScreenTitle = false }: Props) {
  const semantic = useMasterpieceSemanticTokens();
  const daVariant = useMasterpieceDaVariant();
  const radius = masterpieceElevationForDa(daVariant).cardRadius;
  const styles = useThemedStyles(() => ({
    h1: {
      fontFamily: Platform.select({ ios: 'Georgia', android: 'serif', default: 'serif' }),
      fontSize: 22,
      color: semantic.text.primary,
      marginBottom: spacing.sm,
    },
    kpiRow: { flexDirection: 'row', gap: 8, marginBottom: spacing.md, alignItems: 'stretch' },
    kpi: { flex: 1, minWidth: 0 },
    section: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginBottom: spacing.xs,
    },
    sectionHint: { ...typography.caption, color: semantic.text.secondary },
    group: {
      borderRadius: radius,
      overflow: 'hidden',
      borderWidth: 1,
      borderColor: semantic.border.subtle,
      backgroundColor: semantic.surface.card,
    },
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      paddingHorizontal: 12,
      paddingVertical: 12,
      minHeight: 62,
    },
    icon: {
      width: 36,
      height: 36,
      borderRadius: 12,
      alignItems: 'center',
      justifyContent: 'center',
    },
    title: { fontSize: 14, fontWeight: '700' as const, color: semantic.text.primary },
    sub: { ...typography.caption, fontSize: 12, color: semantic.text.secondary, marginTop: 3 },
    foot: { ...typography.caption, color: semantic.text.secondary, marginTop: spacing.sm, lineHeight: 18 },
  }));

  const { kpis, weekLabel, rows } = overview;

  return (
    <View testID="habits-week-list-root">
      {showScreenTitle ? (
        <Text style={styles.h1} accessibilityRole="header">
          Habitudes
        </Text>
      ) : null}
      <View style={styles.kpiRow}>
        <View style={styles.kpi}>
          <MasterpieceMetricTile
            testID="habits-kpi-active-week"
            label="Jours actifs"
            value={`${kpis.activeDaysInWeek}/7`}
            borderColor={semantic.accent.reward}
          />
        </View>
        <View style={styles.kpi}>
          <MasterpieceMetricTile
            testID="habits-kpi-today"
            label="Aujourd'hui"
            value={`${kpis.categoriesActiveToday}/7`}
            borderColor={semantic.accent.interactive}
          />
        </View>
        <View style={styles.kpi}>
          <MasterpieceMetricTile
            testID="habits-kpi-peak"
            label="Pic / jour"
            value={String(kpis.peakCategoriesPerDay)}
            borderColor={semantic.feedback.success}
          />
        </View>
      </View>
      <View style={styles.section}>
        <Text style={{ ...typography.subtitle, color: semantic.text.primary, fontSize: 18 }}>
          Cette semaine
        </Text>
        <Text style={styles.sectionHint}>{weekLabel}</Text>
      </View>
      <View style={styles.group} testID="habits-week-list-group">
        {rows.map((row, index) => {
          const cat = HABIT_CATEGORY_BY_ID[row.categoryId];
          return (
            <Pressable
              key={row.categoryId}
              accessibilityRole="button"
              testID={`habit-week-row-${row.categoryId}`}
              onPress={() => onSelect(row.categoryId)}
              style={({ pressed }) => [
                styles.row,
                index > 0 ? { borderTopWidth: 1, borderTopColor: semantic.border.subtle } : null,
                pressed && { opacity: 0.92 },
              ]}
            >
              <View
                style={[
                  styles.icon,
                  { backgroundColor: mixToward(cat.color, '#0a1518', 0.72), borderWidth: 1, borderColor: mixToward(cat.color, '#ffffff', 0.22) },
                ]}
              >
                <HabitCategoryIcon categoryId={row.categoryId} size={20} color={cat.color} />
              </View>
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text style={[styles.title, { color: semantic.text.primary }]} numberOfLines={1}>
                  {cat.label}
                </Text>
                <Text style={styles.sub} numberOfLines={2} adjustsFontSizeToFit minimumFontScale={0.85}>
                  {row.summaryLine}
                </Text>
              </View>
              <HabitWeekSparkline values={row.sparkValues} color={cat.color} width={72} height={28} />
              <ChevronRight size={15} color={semantic.text.secondary} />
            </Pressable>
          );
        })}
      </View>
      <Text style={styles.foot}>
        Chaque barre correspond à un jour (lun. → dim.), propre à chaque catégorie.
      </Text>
    </View>
  );
}