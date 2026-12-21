import { addDays, localDateWithDayStart } from '../../domain/rules/dates';

export const REDEMPTION_FIXTURE_TZ = 'Europe/Paris';
export const REDEMPTION_FIXTURE_DAY_START = 4;

/** Fenêtre glissante ~90 jours ancrée sur « aujourd’hui » (fuseau fixture). */
export function redemptionFixtureWindow(now: Date = new Date()) {
  const anchorEnd = localDateWithDayStart(now, REDEMPTION_FIXTURE_DAY_START, REDEMPTION_FIXTURE_TZ);
  const anchorStart = addDays(anchorEnd, -89);
  const profileAt = `${addDays(anchorStart, -7)}T08:00:00.000Z`;
  return { TZ: REDEMPTION_FIXTURE_TZ, anchorEnd, anchorStart, profileAt };
}

export function isoAtLocalNoon(localDate: string): string {
  return `${localDate}T12:00:00.000Z`;
}