import { addDays, pad2 } from './dates';

export type BilanCellKind = 'inMonth' | 'padding';

export interface BilanCalendarCell {
  kind: BilanCellKind;
  /** YYYY-MM-DD when kind is inMonth. */
  localDate: string | null;
  /** 0 = Monday … 6 = Sunday (ISO weekday). */
  weekday: number;
  weekRow: number;
}

const WEEKDAY_LABELS = ['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim'] as const;

export function weekdayLabels(): readonly string[] {
  return WEEKDAY_LABELS;
}

/** ISO weekday: Monday = 0 … Sunday = 6. */
export function isoWeekdayFromLocalDate(localDate: string): number {
  const [y, m, d] = localDate.split('-').map(Number);
  const dow = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
  return (dow + 6) % 7;
}

export function parseYearMonth(localDate: string): { year: number; month: number } {
  const [y, m] = localDate.split('-').map(Number);
  return { year: y, month: m };
}

export function formatYearMonth(year: number, month: number): string {
  return `${year}-${pad2(month)}`;
}

export function monthTitleFr(year: number, month: number): string {
  const anchor = new Date(Date.UTC(year, month - 1, 1));
  return new Intl.DateTimeFormat('fr-FR', { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(anchor);
}

export function firstDayOfMonth(year: number, month: number): string {
  return `${year}-${pad2(month)}-01`;
}

export function lastDayOfMonth(year: number, month: number): string {
  const next = month === 12 ? { y: year + 1, m: 1 } : { y: year, m: month + 1 };
  return addDays(`${next.y}-${pad2(next.m)}-01`, -1);
}

export function datesInMonth(year: number, month: number): string[] {
  const start = firstDayOfMonth(year, month);
  const end = lastDayOfMonth(year, month);
  const out: string[] = [];
  let cur = start;
  while (cur <= end) {
    out.push(cur);
    cur = addDays(cur, 1);
  }
  return out;
}

/** Grid Lun→Dim, avec cases de remplissage en début/fin de mois. */
export function buildMonthGrid(year: number, month: number): BilanCalendarCell[] {
  const days = datesInMonth(year, month);
  if (days.length === 0) return [];
  const lead = isoWeekdayFromLocalDate(days[0]);
  const cells: BilanCalendarCell[] = [];
  for (let i = 0; i < lead; i += 1) {
    cells.push({ kind: 'padding', localDate: null, weekday: i % 7, weekRow: 0 });
  }
  for (let i = 0; i < days.length; i += 1) {
    const weekday = isoWeekdayFromLocalDate(days[i]);
    const weekRow = Math.floor((lead + i) / 7);
    cells.push({ kind: 'inMonth', localDate: days[i], weekday, weekRow });
  }
  const tail = (7 - (cells.length % 7)) % 7;
  const lastRow = cells.length > 0 ? cells[cells.length - 1].weekRow : 0;
  for (let i = 0; i < tail; i += 1) {
    cells.push({
      kind: 'padding',
      localDate: null,
      weekday: (lead + days.length + i) % 7,
      weekRow: lastRow + (lead + days.length + i >= (lastRow + 1) * 7 ? 1 : 0),
    });
  }
  // Normalise weekRow after full grid
  return cells.map((c, idx) => ({ ...c, weekRow: Math.floor(idx / 7) }));
}

export function shiftMonth(year: number, month: number, delta: number): { year: number; month: number } {
  let m = month + delta;
  let y = year;
  while (m < 1) {
    m += 12;
    y -= 1;
  }
  while (m > 12) {
    m -= 12;
    y += 1;
  }
  return { year: y, month: m };
}