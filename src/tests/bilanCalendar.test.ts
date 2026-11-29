import {
  buildMonthGrid,
  datesInMonth,
  isoWeekdayFromLocalDate,
  shiftMonth,
} from '../domain/rules/bilanCalendar';

describe('bilanCalendar', () => {
  test('semaine commence lundi (mars 2026)', () => {
    expect(isoWeekdayFromLocalDate('2026-03-02')).toBe(0);
    expect(isoWeekdayFromLocalDate('2026-03-01')).toBe(6);
    const grid = buildMonthGrid(2026, 3);
    const firstInMonth = grid.find((c) => c.localDate === '2026-03-01');
    expect(firstInMonth?.weekday).toBe(6);
    const mar2 = grid.find((c) => c.localDate === '2026-03-02');
    expect(mar2?.weekday).toBe(0);
  });

  test('grille 7 colonnes complète', () => {
    const grid = buildMonthGrid(2026, 2);
    expect(grid.length % 7).toBe(0);
    const inMonth = grid.filter((c) => c.kind === 'inMonth');
    expect(inMonth.length).toBe(datesInMonth(2026, 2).length);
  });

  test('navigation mois', () => {
    expect(shiftMonth(2026, 1, -1)).toEqual({ year: 2025, month: 12 });
    expect(shiftMonth(2026, 12, 1)).toEqual({ year: 2027, month: 1 });
  });
});