import type { ChartPoint } from './BilanCharts';

/** Découpe une série en segments continus (null = trou). */
export function segmentsFromPoints(points: ChartPoint[]): ChartPoint[][] {
  const out: ChartPoint[][] = [];
  let cur: ChartPoint[] = [];
  for (const p of points) {
    if (p.value == null) {
      if (cur.length) out.push(cur);
      cur = [];
      continue;
    }
    cur.push(p);
  }
  if (cur.length) out.push(cur);
  return out;
}