import type { Db } from '../../data/db/client';
import type { SqlRunner } from '../../data/db/sqlRunner';
import * as diversRepo from '../../data/db/repositories/diversRepo';
import type { DiversCompletionRow, DiversDaySlotsRow } from '../../data/db/repositories/diversRepo';
import * as profileRepo from '../../data/db/repositories/profileRepo';
import {
  DIVERS_ACTIVITY_BY_ID,
  DIVERS_CUSTOM_LABEL_MAX_LEN,
  DIVERS_SLOT_POOL_IDS,
  isDiversActivityId,
  type DiversActivityDef,
} from '../../data/content/diversActivities';
import { alcoholLogicalDate } from '../rules/alcohol';
import { addDays } from '../rules/dates';
import { createId } from '../../utils/id';
import { compensateAndReleaseEvidence } from './economyCompensationService';
import { creditRealActionBase } from './realActionRewardService';
import {
  countDiversPaidBaseRewardsLogicalDay,
  DIVERS_MAX_REWARDED_BASE_PER_DAY,
} from '../economy/diversEconomyLimits';
import type { RealActionFeedback } from './realActionRewardPolicy';
import { diversRealActionEvidenceGroup } from '../economy/diversEconomyScope';

/**
 * Journal Divers V1-04A — petites activités facultatives.
 * Or : récompense de base via `realActionRewardService` ; bonus de mission via les quêtes.
 * « Passer » propose tout de suite une autre suggestion (sans pénalité ni or).
 * « Remplacer » enchaîne aussi une nouvelle idée (sans limite journalière).
 */

export interface DiversOpts {
  now?: Date;
  timeZone?: string | null;
  dayStartHour?: number;
}

interface Ctx {
  now: Date;
  timeZone: string | undefined;
  dayStartHour: number;
  today: string;
}

async function resolveCtx(db: SqlRunner, opts: DiversOpts): Promise<Ctx> {
  const profile =
    opts.timeZone !== undefined && opts.dayStartHour !== undefined ? null : await profileRepo.getProfile(db);
  const now = opts.now ?? new Date();
  const timeZone = (opts.timeZone !== undefined ? opts.timeZone : profile?.timezone) ?? undefined;
  const dayStartHour = opts.dayStartHour ?? profile?.dayStartHour ?? 4;
  const today = alcoholLogicalDate(now, timeZone, dayStartHour);
  return { now, timeZone, dayStartHour, today };
}

const MAX_SLOTS = 2;
/** Confirmations actives max par jour civil (hors idempotence client). */
export const DIVERS_MAX_CONFIRMATIONS_PER_DAY = 3;

/** Déterministe pour un jour donné (persistance stable après redémarrage). */
function hashSeed(localDate: string, index: number): number {
  let h = 2166136261;
  const s = `${localDate}:${index}`;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function pickFromPool(pool: readonly string[], seed: number): string {
  if (pool.length === 0) return DIVERS_SLOT_POOL_IDS[0]!;
  return pool[seed % pool.length]!;
}

function buildExclude(
  slots: DiversDaySlotsRow | null,
  extra: Set<string>,
  yesterdayIds: string[],
): Set<string> {
  const ex = new Set(extra);
  if (slots) {
    ex.add(slots.slot0ActivityId);
    ex.add(slots.slot1ActivityId);
  }
  for (const id of yesterdayIds) ex.add(id);
  return ex;
}

function freshPair(localDate: string, exclude: Set<string>): [string, string] {
  const pool = DIVERS_SLOT_POOL_IDS.filter((id) => !exclude.has(id));
  const fallback = [...DIVERS_SLOT_POOL_IDS];
  const a = pickFromPool(pool.length >= 1 ? pool : fallback, hashSeed(localDate, 0));
  const poolB = (pool.length >= 2 ? pool : fallback).filter((id) => id !== a);
  const b = pickFromPool(poolB.length >= 1 ? poolB : fallback, hashSeed(localDate, 1));
  if (a === b && fallback.length > 1) {
    const alt = fallback.find((id) => id !== a) ?? b;
    return [a, alt];
  }
  return [a, b];
}

async function yesterdayActivityIds(db: SqlRunner, today: string): Promise<string[]> {
  const prev = addDays(today, -1);
  const slots = await diversRepo.getDaySlots(db, prev);
  const ids: string[] = [];
  if (slots) {
    ids.push(slots.slot0ActivityId, slots.slot1ActivityId);
  }
  const confirmed = await diversRepo.listCompletionsForDay(db, prev);
  for (const c of confirmed) ids.push(c.activityId);
  return [...new Set(ids)];
}

async function repairInvalidSlotIds(
  tx: SqlRunner,
  ctx: Ctx,
  slots: DiversDaySlotsRow,
): Promise<DiversDaySlotsRow> {
  let s0 = slots.slot0ActivityId;
  let s1 = slots.slot1ActivityId;
  let changed = false;
  if (!isDiversActivityId(s0)) {
    const exclude = buildExclude(slots, new Set(), []);
    s0 = pickReplacement(exclude, ctx.today, 0);
    changed = true;
  }
  if (!isDiversActivityId(s1)) {
    const patched = { ...slots, slot0ActivityId: s0 };
    const exclude = buildExclude(patched, new Set(), []);
    s1 = pickReplacement(exclude, ctx.today, 1);
    changed = true;
  }
  if (!changed) return slots;
  const at = ctx.now.toISOString();
  await diversRepo.upsertDaySlots(tx, {
    ...slots,
    slot0ActivityId: s0,
    slot1ActivityId: s1,
    updatedAt: at,
  });
  return (await diversRepo.getDaySlots(tx, ctx.today))!;
}

async function ensureDaySlots(tx: SqlRunner, ctx: Ctx): Promise<DiversDaySlotsRow> {
  const existing = await diversRepo.getDaySlots(tx, ctx.today);
  if (existing) return repairInvalidSlotIds(tx, ctx, existing);
  const yesterday = await yesterdayActivityIds(tx, ctx.today);
  const [s0, s1] = freshPair(ctx.today, buildExclude(null, new Set(), yesterday));
  const at = ctx.now.toISOString();
  const row = {
    localDate: ctx.today,
    slot0ActivityId: s0,
    slot1ActivityId: s1,
    replacementsUsed: 0,
    createdAt: at,
    updatedAt: at,
  };
  await diversRepo.upsertDaySlots(tx, row);
  await diversRepo.insertEvent(tx, {
    id: createId('dev'),
    kind: 'slots_generated',
    localDate: ctx.today,
    occurredAt: at,
    payloadJson: JSON.stringify({ slot0: s0, slot1: s1 }),
  });
  return (await diversRepo.getDaySlots(tx, ctx.today))!;
}

export interface DiversSuggestionSlot {
  slotIndex: 0 | 1;
  activityId: string;
  activity: DiversActivityDef;
  /** Conservé pour rétrocompatibilité schéma ; après « Passer », l'activité est remplacée (passed reste faux). */
  passed: boolean;
}

function suggestionsFromSlots(slots: DiversDaySlotsRow): DiversSuggestionSlot[] {
  const out: DiversSuggestionSlot[] = [];
  for (const [idx, activityId, passed] of [
    [0, slots.slot0ActivityId, slots.slot0Passed],
    [1, slots.slot1ActivityId, slots.slot1Passed],
  ] as const) {
    const activity = DIVERS_ACTIVITY_BY_ID[activityId];
    if (activity) out.push({ slotIndex: idx, activityId, activity, passed });
  }
  return out;
}

export interface DiversDashboard {
  nowIso: string;
  timeZone: string | undefined;
  dayStartHour: number;
  today: string;
  suggestions: DiversSuggestionSlot[];
  replacementsRemaining: number;
  todayCompletions: DiversCompletionRow[];
  recentHistory: DiversCompletionRow[];
}

export async function getDiversDashboard(db: Db, opts: DiversOpts = {}): Promise<DiversDashboard> {
  // Slots du jour : courte transaction exclusive ; lectures dashboard hors lock (smoke CI / trackers enchaînés).
  await db.withExclusiveTransactionAsync(async (tx) => {
    const ctx = await resolveCtx(tx, opts);
    await ensureDaySlots(tx, ctx);
  });
  const ctx = await resolveCtx(db, opts);
  let slots = await diversRepo.getDaySlots(db, ctx.today);
  if (!slots) {
    await db.withExclusiveTransactionAsync(async (tx) => {
      const txCtx = await resolveCtx(tx, opts);
      slots = await ensureDaySlots(tx, txCtx);
    });
    slots = (await diversRepo.getDaySlots(db, ctx.today)) ?? slots;
  }
  if (!slots) throw new Error('divers: day slots missing after ensure');
  const suggestions = suggestionsFromSlots(slots);
  const todayCompletions = await diversRepo.listCompletionsForDay(db, ctx.today, true);
  const recentHistory = await diversRepo.listRecentCompletions(db, 12, true);
  return {
    nowIso: ctx.now.toISOString(),
    timeZone: ctx.timeZone,
    dayStartHour: ctx.dayStartHour,
    today: ctx.today,
    suggestions,
    replacementsRemaining: 999,
    todayCompletions,
    recentHistory,
  };
}

function pickReplacement(exclude: Set<string>, localDate: string, slotIndex: number): string {
  const pool = DIVERS_SLOT_POOL_IDS.filter((id) => !exclude.has(id));
  if (pool.length === 0) {
    return pickFromPool(DIVERS_SLOT_POOL_IDS, hashSeed(localDate, 10 + slotIndex));
  }
  return pickFromPool(pool, hashSeed(localDate, 20 + slotIndex));
}

export type PassSuggestionResult = { ok: true; dashboard: DiversDashboard } | { ok: false; code: 'invalid_slot' };

/** Passer : autre suggestion immédiate, sans pénalité ni consommation d'un quota. */
export async function passDiversSuggestion(
  db: Db,
  slotIndex: 0 | 1,
  opts: DiversOpts = {},
): Promise<PassSuggestionResult> {
  if (slotIndex !== 0 && slotIndex !== 1) return { ok: false, code: 'invalid_slot' };
  let result: PassSuggestionResult = { ok: false, code: 'invalid_slot' };
  await db.withExclusiveTransactionAsync(async (tx) => {
    const ctx = await resolveCtx(tx, opts);
    const slots = await ensureDaySlots(tx, ctx);
    const at = ctx.now.toISOString();
    const current = slotIndex === 0 ? slots.slot0ActivityId : slots.slot1ActivityId;
    if (await diversRepo.findActiveCompletionForActivity(tx, ctx.today, current)) {
      result = { ok: true, dashboard: await buildDashboardInTx(tx, ctx) };
      return;
    }
    const exclude = buildExclude(slots, new Set([current]), []);
    const next = pickReplacement(exclude, ctx.today, slotIndex + 3);
    await diversRepo.upsertDaySlots(tx, {
      localDate: slots.localDate,
      slot0ActivityId: slotIndex === 0 ? next : slots.slot0ActivityId,
      slot1ActivityId: slotIndex === 1 ? next : slots.slot1ActivityId,
      slot0Passed: false,
      slot1Passed: false,
      replacementsUsed: slots.replacementsUsed,
      createdAt: slots.createdAt,
      updatedAt: at,
    });
    await diversRepo.insertEvent(tx, {
      id: createId('dev'),
      kind: 'suggestion_passed',
      activityId: current,
      slotIndex,
      localDate: ctx.today,
      occurredAt: at,
      payloadJson: JSON.stringify({ replacedBy: next }),
    });
    result = { ok: true, dashboard: await buildDashboardInTx(tx, ctx) };
  });
  return result;
}


async function rotateSlotAfterDone(tx: SqlRunner, ctx: Ctx, slots: DiversDaySlotsRow, slotIndex: 0 | 1): Promise<void> {
  const at = ctx.now.toISOString();
  const current = slotIndex === 0 ? slots.slot0ActivityId : slots.slot1ActivityId;
  const exclude = buildExclude(slots, new Set([current]), []);
  const next = pickReplacement(exclude, ctx.today, slotIndex + 7);
  await diversRepo.upsertDaySlots(tx, {
    localDate: slots.localDate,
    slot0ActivityId: slotIndex === 0 ? next : slots.slot0ActivityId,
    slot1ActivityId: slotIndex === 1 ? next : slots.slot1ActivityId,
    slot0Passed: slotIndex === 0 ? false : slots.slot0Passed,
    slot1Passed: slotIndex === 1 ? false : slots.slot1Passed,
    replacementsUsed: slots.replacementsUsed,
    createdAt: slots.createdAt,
    updatedAt: at,
  });
  await diversRepo.insertEvent(tx, {
    id: createId('dev'),
    kind: 'suggestion_auto_replaced',
    activityId: current,
    slotIndex,
    localDate: ctx.today,
    occurredAt: at,
    payloadJson: JSON.stringify({ replacedBy: next }),
  });
}

async function buildDashboardInTx(tx: SqlRunner, ctx: Ctx): Promise<DiversDashboard> {
  const slots = (await diversRepo.getDaySlots(tx, ctx.today))!;
  const suggestions = suggestionsFromSlots(slots);
  return {
    nowIso: ctx.now.toISOString(),
    timeZone: ctx.timeZone,
    dayStartHour: ctx.dayStartHour,
    today: ctx.today,
    suggestions,
    replacementsRemaining: 999,
    todayCompletions: await diversRepo.listCompletionsForDay(tx, ctx.today, true),
    recentHistory: await diversRepo.listRecentCompletions(tx, 12, true),
  };
}

export type ReplaceSuggestionResult =
  | { ok: true; dashboard: DiversDashboard }
  | { ok: false; code: 'limit_reached' | 'invalid_slot' | 'already_done' };

/** Remplacement explicite : nouvelle idée, sans limite journalière. */
export async function replaceDiversSuggestion(
  db: Db,
  slotIndex: 0 | 1,
  opts: DiversOpts = {},
): Promise<ReplaceSuggestionResult> {
  let result: ReplaceSuggestionResult = { ok: false, code: 'invalid_slot' };
  await db.withExclusiveTransactionAsync(async (tx) => {
    const ctx = await resolveCtx(tx, opts);
    const slots = await ensureDaySlots(tx, ctx);
    const at = ctx.now.toISOString();
    const current = slotIndex === 0 ? slots.slot0ActivityId : slots.slot1ActivityId;
    if (await diversRepo.findActiveCompletionForActivity(tx, ctx.today, current)) {
      result = { ok: false, code: 'already_done' };
      return;
    }
    const exclude = buildExclude(slots, new Set([current]), []);
    const next = pickReplacement(exclude, ctx.today, slotIndex + 5);
    await diversRepo.upsertDaySlots(tx, {
      localDate: slots.localDate,
      slot0ActivityId: slotIndex === 0 ? next : slots.slot0ActivityId,
      slot1ActivityId: slotIndex === 1 ? next : slots.slot1ActivityId,
      slot0Passed: slotIndex === 0 ? false : slots.slot0Passed,
      slot1Passed: slotIndex === 1 ? false : slots.slot1Passed,
      replacementsUsed: slots.replacementsUsed,
      createdAt: slots.createdAt,
      updatedAt: at,
    });
    await diversRepo.insertEvent(tx, {
      id: createId('dev'),
      kind: 'suggestion_replaced',
      activityId: current,
      slotIndex,
      localDate: ctx.today,
      occurredAt: at,
      payloadJson: JSON.stringify({ replacedBy: next }),
    });
    result = { ok: true, dashboard: await buildDashboardInTx(tx, ctx) };
  });
  return result;
}

export type ConfirmActivityResult =
  | { ok: true; completion: DiversCompletionRow; duplicate: boolean; message: string; realAction?: RealActionFeedback | null }
  | { ok: false; code: 'invalid_activity' | 'not_suggested' | 'passed' | 'daily_limit' };

export async function confirmDiversActivity(
  db: Db,
  activityId: string,
  clientRequestId?: string | null,
  opts: DiversOpts & {
    allowCatalog?: boolean;
    rotateSlot?: 0 | 1;
    explicitNew?: boolean;
    customLabel?: string | null;
  } = {},
): Promise<ConfirmActivityResult> {
  if (!isDiversActivityId(activityId)) return { ok: false, code: 'invalid_activity' };
  const trimmedLabel =
    activityId === 'custom_other' ? (opts.customLabel ?? '').trim() : (opts.customLabel ?? '').trim() || null;
  if (activityId === 'custom_other' && !trimmedLabel) {
    return { ok: false, code: 'invalid_activity' };
  }
  if (trimmedLabel && trimmedLabel.length > DIVERS_CUSTOM_LABEL_MAX_LEN) {
    return { ok: false, code: 'invalid_activity' };
  }
  let result: ConfirmActivityResult = { ok: false, code: 'not_suggested' };
  await db.withExclusiveTransactionAsync(async (tx) => {
    const ctx = await resolveCtx(tx, opts);
    if (clientRequestId) {
      const existing = await diversRepo.getCompletionByRequestId(tx, clientRequestId);
      if (existing) {
        result = {
          ok: true,
          completion: existing,
          duplicate: true,
          message: 'Cette confirmation était déjà enregistrée.',
        };
        return;
      }
    }
    if (!opts.explicitNew) {
      if (activityId === 'custom_other' && trimmedLabel) {
        const sameLabel = await diversRepo.findActiveCustomOtherWithLabel(tx, ctx.today, trimmedLabel);
        if (sameLabel) {
          result = {
            ok: true,
            completion: sameLabel,
            duplicate: true,
            message: 'Cette activité personnalisée est déjà notée aujourd\'hui.',
          };
          return;
        }
      } else if (activityId !== 'custom_other') {
        const sameDay = await diversRepo.findActiveCompletionForActivity(tx, ctx.today, activityId);
        if (sameDay) {
          result = {
            ok: true,
            completion: sameDay,
            duplicate: true,
            message: 'Déjà noté aujourd\'hui pour cette activité.',
          };
          return;
        }
      }
    }
    const activityCount = await diversRepo.countActiveCompletionsForDailyScope(
      tx,
      ctx.today,
      activityId,
      trimmedLabel,
    );
    if (activityCount >= DIVERS_MAX_CONFIRMATIONS_PER_DAY) {
      result = { ok: false, code: 'daily_limit' };
      return;
    }
    const slots = await ensureDaySlots(tx, ctx);
    const inSlots = activityId === slots.slot0ActivityId || activityId === slots.slot1ActivityId;
    const allowCatalog = !!opts.allowCatalog;
    if (!inSlots && !allowCatalog) {
      const hadCompletionToday = await diversRepo.getFirstCompletionForActivity(tx, ctx.today, activityId);
      if (!hadCompletionToday && !opts.explicitNew) {
        result = { ok: false, code: 'not_suggested' };
        return;
      }
    }
    if (inSlots) {
      const slotPassed = activityId === slots.slot0ActivityId ? slots.slot0Passed : slots.slot1Passed;
      if (slotPassed) {
        result = { ok: false, code: 'passed' };
        return;
      }
    }
    const at = ctx.now.toISOString();
    const id = createId('dvc');
    await diversRepo.insertCompletion(tx, {
      id,
      clientRequestId: clientRequestId ?? null,
      activityId,
      customLabel: trimmedLabel,
      confirmedAt: at,
      localDate: ctx.today,
      createdAt: at,
      updatedAt: at,
    });
    await diversRepo.insertEvent(tx, {
      id: createId('dev'),
      kind: 'activity_confirmed',
      activityId,
      localDate: ctx.today,
      completionId: id,
      occurredAt: at,
    });
    const completion = (await diversRepo.getCompletion(tx, id))!;
    const title = trimmedLabel || DIVERS_ACTIVITY_BY_ID[activityId]?.title || 'Activité';
    const occurrenceIndex =
      activityId === 'custom_other'
        ? 0
        : await diversRepo.countCompletionsForActivityOnDate(tx, ctx.today, activityId) - 1;
    const evidenceGroup = diversRealActionEvidenceGroup(
      ctx.today,
      activityId,
      trimmedLabel,
      occurrenceIndex,
    );
    const rewardedToday = await countDiversPaidBaseRewardsLogicalDay(tx, ctx.today);
    const mayGrantBase = rewardedToday < DIVERS_MAX_REWARDED_BASE_PER_DAY;
    const realAction = mayGrantBase
      ? await creditRealActionBase(
          tx,
          {
            evidenceKey: `divers_activity:${id}`,
            evidenceGroup,
            source: 'divers',
            actionKind: 'divers_activity',
            occurredAt: at,
          },
          ctx.now,
        )
      : ({ baseGold: 0, capReached: true, nonPaymentReason: 'cap_reached' } satisfies RealActionFeedback);
    result = {
      ok: true,
      completion,
      duplicate: false,
      message: `Noté : ${title}.`,
      realAction,
    };
    if (!allowCatalog) {
      for (const idx of [0, 1] as const) {
        const sid = idx === 0 ? slots.slot0ActivityId : slots.slot1ActivityId;
        if (sid === activityId) await rotateSlotAfterDone(tx, ctx, slots, idx);
      }
    } else if (opts.rotateSlot === 0 || opts.rotateSlot === 1) {
      await rotateSlotAfterDone(tx, ctx, slots, opts.rotateSlot);
    }
  });
  return result;
}

export type CancelCompletionResult =
  | { ok: true; compensation?: { reversedGold: number; debtGold: number } }
  | { ok: false; code: 'not_found' | 'already_cancelled' };

export async function cancelDiversCompletion(db: Db, id: string, opts: DiversOpts = {}): Promise<CancelCompletionResult> {
  let result: CancelCompletionResult = { ok: false, code: 'not_found' };
  await db.withExclusiveTransactionAsync(async (tx) => {
    const ctx = await resolveCtx(tx, opts);
    const cur = await diversRepo.getCompletion(tx, id);
    if (!cur) return;
    if (cur.status === 'cancelled') {
      result = { ok: false, code: 'already_cancelled' };
      return;
    }
    const compensation = await compensateAndReleaseEvidence(
      tx,
      `divers_activity:${id}`,
      'Annulation activité Divers',
      ctx.now,
    );
    const at = ctx.now.toISOString();
    await diversRepo.cancelCompletion(tx, id, at, at);
    await diversRepo.insertEvent(tx, {
      id: createId('dev'),
      kind: 'completion_cancelled',
      activityId: cur.activityId,
      localDate: cur.localDate,
      completionId: id,
      occurredAt: at,
    });
    result = { ok: true, compensation };
  });
  return result;
}

export interface DiversEvidence {
  evidenceKey: string;
  completionId: string;
  activityId: string;
  confirmedAt: string;
  localDate: string;
  status: 'active' | 'cancelled';
}

export async function listDiversEvidence(
  db: Db,
  range?: { sinceIso?: string; untilIso?: string },
): Promise<DiversEvidence[]> {
  let sql = `SELECT id, activity_id, confirmed_at, local_date, status FROM divers_completions WHERE status = 'active'`;
  const args: string[] = [];
  if (range?.sinceIso) {
    sql += ` AND confirmed_at >= ?`;
    args.push(range.sinceIso);
  }
  if (range?.untilIso) {
    sql += ` AND confirmed_at <= ?`;
    args.push(range.untilIso);
  }
  sql += ` ORDER BY confirmed_at ASC`;
  const rows = await db.getAllAsync<Record<string, unknown>>(sql, ...args);
  return rows.map((r) => ({
    evidenceKey: `divers_activity:${r.id}`,
    completionId: String(r.id),
    activityId: String(r.activity_id),
    confirmedAt: String(r.confirmed_at),
    localDate: String(r.local_date),
    status: String(r.status) as 'active',
  }));
}

/** Exposé pour tests : nombre d’activités catalogue. */
export function diversCatalogSize(): number {
  return DIVERS_SLOT_POOL_IDS.length;
}