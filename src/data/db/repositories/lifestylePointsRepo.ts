import type { Db } from '../client';
import type { SqlRunner } from '../sqlRunner';
import { createId } from '../../../utils/id';
import type { LifestylePointsCategory } from '../../../domain/economy/lifestylePointsPolicy';
import { localDateWithDayStart } from '../../../domain/rules/dates';

type Conn = Db | SqlRunner;

export type LifestylePointsLedgerRow = {
  id: string;
  amount: number;
  category: string;
  origin: string;
  evidenceKey: string | null;
  idempotencyKey: string;
  compensationRef: string | null;
  scaleVersion: number;
  occurredAt: string;
  createdAt: string;
};

function mapRow(r: Record<string, unknown>): LifestylePointsLedgerRow {
  return {
    id: String(r.id),
    amount: Number(r.amount),
    category: String(r.category),
    origin: String(r.origin),
    evidenceKey: r.evidence_key != null ? String(r.evidence_key) : null,
    idempotencyKey: String(r.idempotency_key),
    compensationRef: r.compensation_ref != null ? String(r.compensation_ref) : null,
    scaleVersion: Number(r.scale_version),
    occurredAt: String(r.occurred_at),
    createdAt: String(r.created_at),
  };
}

export async function getTotalPoints(db: Conn): Promise<number> {
  const row = await db.getFirstAsync<{ s: number | null }>(
    `SELECT COALESCE(SUM(amount), 0) AS s FROM lifestyle_points_ledger`,
  );
  return Number(row?.s ?? 0);
}

/** Points issus des actions admissibles — hors récompenses de succès (évite boucle points_total). */
export async function getActivityPointsTotal(db: Conn): Promise<number> {
  const row = await db.getFirstAsync<{ s: number | null }>(
    `SELECT COALESCE(SUM(amount), 0) AS s FROM lifestyle_points_ledger
     WHERE evidence_key IS NULL OR evidence_key NOT LIKE 'lifestyle-achievement:%'`,
  );
  return Number(row?.s ?? 0);
}

export async function sumPointsBetweenLocalDates(db: Conn, from: string, to: string): Promise<number> {
  const row = await db.getFirstAsync<{ s: number | null }>(
    `SELECT COALESCE(SUM(amount), 0) AS s FROM lifestyle_points_ledger
     WHERE substr(occurred_at, 1, 10) >= ? AND substr(occurred_at, 1, 10) <= ?`,
    from,
    to,
  );
  return Number(row?.s ?? 0);
}

export async function listRecentFiltered(
  db: Conn,
  opts: { limit?: number; category?: string | null; localFrom?: string; localTo?: string } = {},
): Promise<LifestylePointsLedgerRow[]> {
  const limit = opts.limit ?? 120;
  const rows = await db.getAllAsync<Record<string, unknown>>(
    `SELECT * FROM lifestyle_points_ledger ORDER BY occurred_at DESC, rowid DESC LIMIT ?`,
    limit * 4,
  );
  return rows
    .map(mapRow)
    .filter((r) => {
      const d = r.occurredAt.slice(0, 10);
      if (opts.localFrom && d < opts.localFrom) return false;
      if (opts.localTo && d > opts.localTo) return false;
      if (opts.category && opts.category !== 'all' && r.category !== opts.category) return false;
      return true;
    })
    .slice(0, limit);
}

export async function sumPointsSince(db: Conn, fromIso: string): Promise<number> {
  const row = await db.getFirstAsync<{ s: number | null }>(
    `SELECT COALESCE(SUM(amount), 0) AS s FROM lifestyle_points_ledger WHERE occurred_at >= ?`,
    fromIso,
  );
  return Number(row?.s ?? 0);
}

export async function hasIdempotencyKey(db: Conn, key: string): Promise<boolean> {
  const row = await db.getFirstAsync<{ c: number }>(
    `SELECT COUNT(*) AS c FROM lifestyle_points_ledger WHERE idempotency_key = ?`,
    key,
  );
  return Number(row?.c ?? 0) > 0;
}

export async function listRecent(
  db: Conn,
  limit = 80,
): Promise<LifestylePointsLedgerRow[]> {
  const rows = await db.getAllAsync<Record<string, unknown>>(
    `SELECT * FROM lifestyle_points_ledger ORDER BY occurred_at DESC, rowid DESC LIMIT ?`,
    limit,
  );
  return rows.map(mapRow);
}

export type InsertLifestylePointsInput = {
  amount: number;
  category: LifestylePointsCategory;
  origin: string;
  evidenceKey?: string | null;
  idempotencyKey: string;
  compensationRef?: string | null;
  scaleVersion: number;
  occurredAt: string;
  createdAt: string;
};

export type InsertLifestylePointsResult =
  | { status: 'inserted'; id: string; amount: number }
  | { status: 'duplicate' };

export async function insertPoints(
  tx: Conn,
  input: InsertLifestylePointsInput,
): Promise<InsertLifestylePointsResult> {
  if (input.amount === 0) return { status: 'duplicate' };
  const dup = await tx.getFirstAsync<{ id: string }>(
    `SELECT id FROM lifestyle_points_ledger WHERE idempotency_key = ?`,
    input.idempotencyKey,
  );
  if (dup) return { status: 'duplicate' };
  const id = createId('lpl');
  await tx.runAsync(
    `INSERT INTO lifestyle_points_ledger
       (id, amount, category, origin, evidence_key, idempotency_key, compensation_ref, scale_version, occurred_at, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    id,
    input.amount,
    input.category,
    input.origin,
    input.evidenceKey ?? null,
    input.idempotencyKey,
    input.compensationRef ?? null,
    input.scaleVersion,
    input.occurredAt,
    input.createdAt,
  );
  return { status: 'inserted', id, amount: input.amount };
}

export async function sumForIdempotencyKey(tx: Conn, key: string): Promise<number> {
  const row = await tx.getFirstAsync<{ s: number | null }>(
    `SELECT COALESCE(SUM(amount), 0) AS s FROM lifestyle_points_ledger WHERE idempotency_key = ?`,
    key,
  );
  return Number(row?.s ?? 0);
}

export async function listForLocalDate(
  db: Conn,
  localDate: string,
  timeZone: string | undefined,
  dayStartHour: number,
): Promise<LifestylePointsLedgerRow[]> {
  const rows = await db.getAllAsync<Record<string, unknown>>(
    `SELECT * FROM lifestyle_points_ledger ORDER BY occurred_at ASC`,
  );
  return rows
    .map(mapRow)
    .filter((r) => localDateWithDayStart(new Date(r.occurredAt), dayStartHour, timeZone) === localDate);
}

export async function sumPositiveForEvidence(tx: Conn, evidenceKey: string): Promise<number> {
  const row = await tx.getFirstAsync<{ s: number | null }>(
    `SELECT COALESCE(SUM(amount), 0) AS s FROM lifestyle_points_ledger
     WHERE evidence_key = ? AND amount > 0`,
    evidenceKey,
  );
  return Number(row?.s ?? 0);
}