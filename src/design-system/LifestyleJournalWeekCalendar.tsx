import { Pressable, Text, View } from 'react-native';
import { addDays } from '@/src/domain/rules/dates';
import { spacing, typography, useThemedStyles } from './theme';

type Props = {
  today: string;
  selectedDate: string;
  onSelectDate: (date: string) => void;
  activityByDate?: Record<string, number>;
};

function weekAround(anchor: string): string[] {
  const out: string[] = [];
  for (let i = -3; i <= 3; i += 1) {
    out.push(addDays(anchor, i));
  }
  return out;
}

export function LifestyleJournalWeekCalendar({ today, selectedDate, onSelectDate, activityByDate }: Props) {
  const days = weekAround(selectedDate);
  const styles = useThemedStyles((colors) => ({
    row: { flexDirection: 'row', justifyContent: 'space-between', gap: spacing.xs, marginVertical: spacing.sm },
    cell: {
      flex: 1,
      alignItems: 'center',
      paddingVertical: spacing.xs,
      borderRadius: 10,
      borderWidth: 1,
      borderColor: colors.line,
      minHeight: 56,
    },
    cellOn: { borderColor: colors.ember, backgroundColor: colors.mist },
    cellToday: { borderColor: colors.success },
    dow: { ...typography.caption, fontSize: 9, color: colors.muted },
    num: { ...typography.caption, color: colors.ink, fontWeight: '700', marginTop: 2 },
    dot: {
      width: 6,
      height: 6,
      borderRadius: 3,
      backgroundColor: colors.ember,
      marginTop: 4,
    },
  }));

  return (
    <View style={styles.row} accessibilityRole="tablist">
      {days.map((d) => {
        const dt = new Date(`${d}T12:00:00`);
        const dow = dt.toLocaleDateString('fr-FR', { weekday: 'short' }).replace('.', '');
        const dom = dt.getDate();
        const selected = d === selectedDate;
        const isToday = d === today;
        const count = activityByDate?.[d] ?? 0;
        return (
          <Pressable
            key={d}
            accessibilityRole="tab"
            accessibilityState={{ selected }}
            onPress={() => onSelectDate(d)}
            style={[styles.cell, selected && styles.cellOn, isToday && styles.cellToday]}
          >
            <Text style={styles.dow}>{dow}</Text>
            <Text style={styles.num}>{dom}</Text>
            {count > 0 ? <View style={styles.dot} /> : null}
          </Pressable>
        );
      })}
    </View>
  );
}