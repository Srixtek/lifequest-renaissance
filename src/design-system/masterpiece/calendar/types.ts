/** Jour affiché dans les calendriers MASTERPIECE (semaine / mois). */
export type CalendarDayVisual = 'empty' | 'activity' | 'selected' | 'today' | 'future' | 'no_data';

export type CalendarDay = {
  localDate: string;
  weekdayLabel: string;
  dayOfMonth: number;
  visual: CalendarDayVisual;
  activityLevel: 0 | 1 | 2 | 3;
  selected: boolean;
  isToday: boolean;
  accessibilityLabel: string;
};