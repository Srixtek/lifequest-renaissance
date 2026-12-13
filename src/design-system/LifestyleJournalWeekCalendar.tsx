import { MasterpieceWeekCalendar } from './masterpiece/calendar/WeekCalendar';
import { weekBoundsMondaySunday } from '@/src/domain/rules/weeklyTracking';

type Props = {
  today: string;
  selectedDate: string;
  onSelectDate: (date: string) => void;
  activityByDate?: Record<string, number>;
};

/** @deprecated Préférer MasterpieceWeekCalendar avec weekAnchor explicite. */
export function LifestyleJournalWeekCalendar({ today, selectedDate, onSelectDate, activityByDate }: Props) {
  const weekStart = weekBoundsMondaySunday(selectedDate).start;
  return (
    <MasterpieceWeekCalendar
      today={today}
      weekAnchor={weekStart}
      selectedDate={selectedDate}
      onSelectDate={onSelectDate}
      activityByDate={activityByDate}
    />
  );
}