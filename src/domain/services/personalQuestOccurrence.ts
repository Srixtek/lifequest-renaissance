import type { SqlRunner } from '../../data/db/sqlRunner';
import type { PersonalQuestDefinitionRow } from '../../data/db/repositories/personalQuestRepo';
import * as personalQuestRepo from '../../data/db/repositories/personalQuestRepo';
import type { Ctx } from './dailyQuestService';
import { isoWeekdayFromLocalDate } from '../rules/bilanCalendar';

/** Clé ISO semaine (lundi) alignée auto-backup hebdo. */
export function isoWeekKeyFromDate(d: Date): string {
  const day = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
  const dayNum = day.getUTCDay() || 7;
  day.setUTCDate(day.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(day.getUTCFullYear(), 0, 1));
  const week = Math.ceil(((day.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
  return `${day.getUTCFullYear()}-W${String(week).padStart(2, '0')}`;
}

export function isoWeekKeyFromLogicalDate(localDate: string): string {
  const [y, m, d] = localDate.split('-').map((x) => Number(x));
  if (!y || !m || !d) return isoWeekKeyFromDate(new Date());
  return isoWeekKeyFromDate(new Date(Date.UTC(y, m - 1, d, 12, 0, 0)));
}

function parseRecurrenceJson(json: string | null): { monthDay?: number; weekDays?: number[] } {
  if (!json) return {};
  try {
    const v = JSON.parse(json) as { monthDay?: number; weekDays?: number[] };
    return v && typeof v === 'object' ? v : {};
  } catch {
    return {};
  }
}

/**
 * Clé d'occurrence stable pour récurrence / permanence (jour logique profil via `ctx.today`).
 */
export async function occurrenceKeyFor(
  db: SqlRunner,
  def: PersonalQuestDefinitionRow,
  ctx: Ctx,
): Promise<string> {
  if (def.kind === 'once') return 'once';
  if (def.kind === 'permanent') {
    const n = await personalQuestRepo.countHistoryRows(db, def.id);
    return `perm:${n + 1}`;
  }
  const kind = def.recurrenceKind ?? 'daily';
  if (kind === 'daily') return `d:${ctx.today}`;
  if (kind === 'weekly') {
    const weekKey = isoWeekKeyFromLogicalDate(ctx.today);
    const { weekDays } = parseRecurrenceJson(def.recurrenceJson);
    if (weekDays?.length) {
      const wd = isoWeekdayFromLocalDate(ctx.today);
      if (!weekDays.includes(wd)) return `w:${weekKey}:skip`;
    }
    return `w:${weekKey}`;
  }
  if (kind === 'monthly') {
    const month = ctx.today.slice(0, 7);
    const { monthDay } = parseRecurrenceJson(def.recurrenceJson);
    if (monthDay != null && monthDay >= 1 && monthDay <= 31) {
      const dayNum = Number(ctx.today.slice(8, 10));
      if (dayNum !== monthDay) return `m:${month}:skip`;
    }
    return `m:${month}`;
  }
  return `d:${ctx.today}`;
}