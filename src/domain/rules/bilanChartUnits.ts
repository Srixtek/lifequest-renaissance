/** Pure chart bucketing and unit labels for Bilan (no DB). */

export function chunk(dates: string[], size: number): string[][] {
  const out: string[][] = [];
  for (let i = 0; i < dates.length; i += size) out.push(dates.slice(i, i + size));
  return out;
}

export function chartBuckets(dates: string[]): { size: number; groups: string[][] } {
  const n = dates.length;
  if (n <= 14) return { size: 1, groups: dates.map((d) => [d]) };
  if (n <= 60) return { size: 7, groups: chunk(dates, 7) };
  if (n <= 120) return { size: 14, groups: chunk(dates, 14) };
  return { size: 30, groups: chunk(dates, 30) };
}

export function bucketLabel(grp: string[]): string {
  if (grp.length === 1) return grp[0]!.slice(5);
  return `${grp[0]!.slice(5)}→${grp[grp.length - 1]!.slice(5)}`;
}

export type BilanChartUnit = 'count' | 'km' | 'min' | 'g' | 'reps';

const UNIT_LABELS: Record<BilanChartUnit, string> = {
  count: 'actions',
  km: 'km (marche)',
  min: 'minutes',
  g: "g d'alcool pur",
  reps: 'répétitions',
};

export function bilanChartUnitLabel(unit: BilanChartUnit): string {
  return UNIT_LABELS[unit];
}