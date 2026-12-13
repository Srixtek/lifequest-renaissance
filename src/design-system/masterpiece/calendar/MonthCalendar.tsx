import { Pressable, Text, View } from 'react-native';
import {
  buildMonthGrid,
  monthTitleFr,
  parseYearMonth,
  weekdayLabels,
} from '@/src/domain/rules/bilanCalendar';
import { spacing, typography, useThemedStyles } from '../../theme';
import { useMasterpieceSemanticTokens } from '../semanticTokens';

type Props = {
  year: number;
  month: number;
  today: string;
  selectedDate: string;
  activityByDate?: Record<string, number>;
  onSelectDate: (localDate: string) => void;
  testID?: string;
};

function dotSize(count: number): number {
  if (count <= 0) return 0;
  if (count <= 2) return 5;
  if (count <= 5) return 7;
  return 9;
}

export function MasterpieceMonthCalendar({
  year,
  month,
  today,
  selectedDate,
  activityByDate,
  onSelectDate,
  testID = 'journal-month-calendar',
}: Props) {
  const semantic = useMasterpieceSemanticTokens();
  const styles = useThemedStyles(() => ({
    weekHead: { flexDirection: 'row', marginBottom: spacing.xs },
    weekLabel: {
      flex: 1,
      textAlign: 'center',
      ...typography.caption,
      fontSize: 10,
      color: semantic.text.secondary,
    },
    grid: { flexDirection: 'row', flexWrap: 'wrap' },
    cell: {
      width: `${100 / 7}%`,
      aspectRatio: 1,
      alignItems: 'center',
      justifyContent: 'center',
      padding: 2,
    },
    inner: {
      width: '100%',
      height: '100%',
      borderRadius: 8,
      alignItems: 'center',
      justifyContent: 'center',
      borderWidth: 1,
      borderColor: 'transparent',
    },
    innerSelected: { borderColor: semantic.accent.interactive, backgroundColor: semantic.surface.inset },
    innerToday: { borderColor: semantic.feedback.success },
    num: { ...typography.caption, fontWeight: '700', color: semantic.text.primary },
    numFuture: { color: semantic.text.secondary, opacity: 0.65 },
    numMuted: { color: semantic.text.secondary },
    dot: { marginTop: 2, borderRadius: 4, backgroundColor: semantic.accent.reward },
  }));

  const grid = buildMonthGrid(year, month);
  const { year: ty, month: tm } = parseYearMonth(today);

  return (
    <View testID={testID}>
      <View style={styles.weekHead}>
        {weekdayLabels().map((w) => (
          <Text key={w} style={styles.weekLabel}>
            {w}
          </Text>
        ))}
      </View>
      <View style={styles.grid}>
        {grid.map((cell, idx) => {
          if (cell.kind === 'padding' || !cell.localDate) {
            return <View key={`pad-${idx}`} style={styles.cell} />;
          }
          const d = cell.localDate;
          const count = activityByDate?.[d] ?? 0;
          const dom = Number(d.split('-')[2]);
          const isFuture = d > today;
          const isToday = d === today;
          const selected = d === selectedDate;
          const inMonth = parseYearMonth(d).month === month;
          return (
            <Pressable
              key={d}
              style={styles.cell}
              accessibilityRole="button"
              accessibilityLabel={`${dom}, ${count > 0 ? `${count} activité(s)` : isFuture ? 'à venir' : 'sans activité'}`}
              onPress={() => onSelectDate(d)}
            >
              <View
                style={[
                  styles.inner,
                  selected && styles.innerSelected,
                  isToday && styles.innerToday,
                ]}
              >
                <Text style={[styles.num, isFuture && styles.numFuture, !inMonth && styles.numMuted]}>{dom}</Text>
                {dotSize(count) > 0 ? <View style={[styles.dot, { width: dotSize(count), height: dotSize(count) }]} /> : null}
              </View>
            </Pressable>
          );
        })}
      </View>
      {ty !== year || tm !== month ? (
        <Text style={{ ...typography.caption, color: semantic.text.secondary, marginTop: spacing.xs }}>
          {monthTitleFr(year, month)} — hors mois en cours
        </Text>
      ) : null}
    </View>
  );
}