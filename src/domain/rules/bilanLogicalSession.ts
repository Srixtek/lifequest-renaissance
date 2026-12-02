import { alcoholLogicalDate, wallClockToInstant } from './alcohol';
import { addDays } from './dates';

function two(n: number): string {
  return n < 10 ? `0${n}` : String(n);
}

/** Début de journée logique (heure murale dayStartHour) en instant UTC. */
export function logicalDayStartInstant(
  localDate: string,
  timeZone: string | undefined,
  dayStartHour: number,
): Date {
  const inst = wallClockToInstant(localDate, `${two(dayStartHour)}:00`, timeZone);
  if (inst) return inst;
  return new Date(`${localDate}T00:00:00.000Z`);
}

export function logicalDayEndInstant(localDate: string, timeZone: string | undefined, dayStartHour: number): Date {
  return logicalDayStartInstant(addDays(localDate, 1), timeZone, dayStartHour);
}

export function utcWindowForLogicalDateRange(
  from: string,
  to: string,
  timeZone: string | undefined,
  dayStartHour: number,
): { startIso: string; endIso: string } {
  const start = logicalDayStartInstant(from, timeZone, dayStartHour);
  const end = logicalDayEndInstant(to, timeZone, dayStartHour);
  return { startIso: start.toISOString(), endIso: end.toISOString() };
}

export function sessionOverlapsLogicalDates(
  startedAtIso: string,
  endedAtIso: string | null,
  fromLocal: string,
  toLocal: string,
  timeZone: string | undefined,
  dayStartHour: number,
): boolean {
  const endIso = endedAtIso ?? startedAtIso;
  const logicalStart = alcoholLogicalDate(new Date(startedAtIso), timeZone, dayStartHour);
  const logicalEnd = alcoholLogicalDate(new Date(endIso), timeZone, dayStartHour);
  return logicalStart <= toLocal && logicalEnd >= fromLocal;
}

/** Secondes de recoupement entre une session close et une fenêtre [début jour logique from … fin jour logique to]. */
export function sessionOverlapSecInLogicalWindow(
  startedAtIso: string,
  endedAtIso: string,
  fromLocal: string,
  toLocal: string,
  timeZone: string | undefined,
  dayStartHour: number,
): number {
  const sessionStart = Date.parse(startedAtIso);
  const sessionEnd = Date.parse(endedAtIso);
  if (!Number.isFinite(sessionStart) || !Number.isFinite(sessionEnd) || sessionEnd <= sessionStart) return 0;
  const winStart = logicalDayStartInstant(fromLocal, timeZone, dayStartHour).getTime();
  const winEnd = logicalDayEndInstant(toLocal, timeZone, dayStartHour).getTime();
  const overlapStart = Math.max(sessionStart, winStart);
  const overlapEnd = Math.min(sessionEnd, winEnd);
  if (overlapEnd <= overlapStart) return 0;
  return Math.floor((overlapEnd - overlapStart) / 1000);
}