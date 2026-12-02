import type { Db } from '../client';
import type { SqlRunner } from '../sqlRunner';
import { recordThresholdsCrossed, tiersReached } from '../../../domain/rules/alcoholMain';

type Conn = Db | SqlRunner;

export type AlcoholAbstinenceStatus = 'active' | 'closed' | 'voided';

export interface AlcoholAbstinenceSession {
  id: string;
  status: AlcoholAbstinenceStatus;
  startedAt: string;
  endedAt: string | null;
  durationSec: number | null;
  endReason: 'drank' | 'voluntary' | null;
  originalEndedAt: string | null;
  voidReason: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface AlcoholAbstinenceClaim {
  id: string;
  kind: 'step' | 'record';
  sessionId: string;
  step: number;
  requestedGold: number;
  grantedGold: number;
  ledgerKey: string;
  claimedAt: string;
}

export interface AlcoholAbstinenceRewardLedgerRow {
  amount: number;
  reason: string;
  createdAt: string;
}

const MIN_TIER_SEC = 6 * 3600;

function mapSession(r: Record<string, unknown>): AlcoholAbstinenceSession {
  return {
    id: String(r.id),
    status: String(r.status) as AlcoholAbstinenceStatus,
    startedAt: String(r.started_at),
    endedAt: r.ended_at != null ? String(r.ended_at) : null,
    durationSec: r.duration_sec != null ? Number(r.duration_sec) : null,
    endReason: r.end_reason != null ? (String(r.end_reason) as AlcoholAbstinenceSession['endReason']) : null,
    originalEndedAt: r.original_ended_at != null ? String(r.original_ended_at) : null,
    voidReason: r.void_reason != null ? String(r.void_reason) : null,
    createdAt: String(r.created_at),
    updatedAt: String(r.updated_at),
  };
}

export async function getActiveSession(db: Conn): Promise<AlcoholAbstinenceSession | null> {
  const r = await db.getFirstAsync<Record<string, unknown>>(
    `SELECT * FROM alcohol_abstinence_sessions WHERE status = 'active' LIMIT 1`,
  );
  return r ? mapSession(r) : null;
}

export async function getSessionById(db: Conn, id: string): Promise<AlcoholAbstinenceSession | null> {
  const r = await db.getFirstAsync<Record<string, unknown>>(`SELECT * FROM alcohol_abstinence_sessions WHERE id = ?`, id);
  return r ? mapSession(r) : null;
}

export async function getLastClosedSession(db: Conn): Promise<AlcoholAbstinenceSession | null> {
  const r = await db.getFirstAsync<Record<string, unknown>>(
    `SELECT * FROM alcohol_abstinence_sessions WHERE status = 'closed' ORDER BY ended_at DESC, created_at DESC LIMIT 1`,
  );
  return r ? mapSession(r) : null;
}

/** Sessions closes dont l'intervalle recoupe l'instant (consommation rétroactive). */
export async function listClosedSessionsContainingInstant(
  db: Conn,
  instantIso: string,
): Promise<AlcoholAbstinenceSession[]> {
  const rows = await db.getAllAsync<Record<string, unknown>>(
    `SELECT * FROM alcohol_abstinence_sessions
     WHERE status = 'closed' AND ended_at IS NOT NULL
       AND started_at < ? AND ended_at > ?
     ORDER BY ended_at DESC`,
    instantIso,
    instantIso,
  );
  return rows.map(mapSession);
}

/** @deprecated Utiliser listClosedSessionsContainingInstant */
export async function listVoluntaryClosedSessionsContainingInstant(
  db: Conn,
  instantIso: string,
): Promise<AlcoholAbstinenceSession[]> {
  return listClosedSessionsContainingInstant(db, instantIso);
}

export async function listRecentSessions(db: Conn, limit: number): Promise<AlcoholAbstinenceSession[]> {
  const rows = await db.getAllAsync<Record<string, unknown>>(
    `SELECT * FROM alcohol_abstinence_sessions WHERE status != 'active' ORDER BY ended_at DESC, created_at DESC LIMIT ?`,
    limit,
  );
  return rows.map(mapSession);
}

export async function insertActiveSession(db: Conn, id: string, startedAt: string): Promise<void> {
  await db.runAsync(
    `INSERT INTO alcohol_abstinence_sessions (id, status, started_at, created_at, updated_at)
     VALUES (?, 'active', ?, ?, ?)`,
    id,
    startedAt,
    startedAt,
    startedAt,
  );
}

export async function closeSession(
  db: Conn,
  id: string,
  endedAt: string,
  durationSec: number,
  updatedAt: string,
  endReason: 'drank' | 'voluntary' = 'drank',
): Promise<boolean> {
  const r = await db.runAsync(
    `UPDATE alcohol_abstinence_sessions
     SET status = 'closed', ended_at = ?, duration_sec = ?, end_reason = ?, updated_at = ?
     WHERE id = ? AND status = 'active'`,
    endedAt,
    durationSec,
    endReason,
    updatedAt,
    id,
  );
  return r.changes === 1;
}

export async function reopenSession(db: Conn, id: string, updatedAt: string): Promise<boolean> {
  const r = await db.runAsync(
    `UPDATE alcohol_abstinence_sessions
     SET status = 'active', ended_at = NULL, duration_sec = NULL, end_reason = NULL, updated_at = ?
     WHERE id = ? AND status = 'closed'`,
    updatedAt,
    id,
  );
  return r.changes === 1;
}

export async function amendSessionEnd(
  db: Conn,
  id: string,
  endedAt: string,
  durationSec: number,
  updatedAt: string,
): Promise<boolean> {
  const r = await db.runAsync(
    `UPDATE alcohol_abstinence_sessions
     SET original_ended_at = COALESCE(original_ended_at, ended_at), ended_at = ?, duration_sec = ?, updated_at = ?
     WHERE id = ? AND status = 'closed'`,
    endedAt,
    durationSec,
    updatedAt,
    id,
  );
  return r.changes === 1;
}

export async function voidSession(
  db: Conn,
  id: string,
  reason: string,
  endedAtIfActive: string,
  updatedAt: string,
): Promise<boolean> {
  const r = await db.runAsync(
    `UPDATE alcohol_abstinence_sessions
     SET status = 'voided', void_reason = ?, ended_at = COALESCE(ended_at, ?), updated_at = ?
     WHERE id = ? AND status IN ('active', 'closed')`,
    reason,
    endedAtIfActive,
    updatedAt,
    id,
  );
  return r.changes === 1;
}

export async function bestClosedDurationSec(db: Conn, excludeSessionId: string | null): Promise<number> {
  const r = await db.getFirstAsync<{ m: number | null }>(
    `SELECT MAX(duration_sec) AS m FROM alcohol_abstinence_sessions
     WHERE status = 'closed' AND (? IS NULL OR id != ?)`,
    excludeSessionId,
    excludeSessionId,
  );
  return Number(r?.m ?? 0);
}

export async function bestClosedDurationBefore(
  db: Conn,
  startedAt: string,
  excludeSessionId: string,
): Promise<number> {
  const r = await db.getFirstAsync<{ m: number | null }>(
    `SELECT MAX(duration_sec) AS m FROM alcohol_abstinence_sessions
     WHERE status = 'closed' AND id != ? AND started_at < ?`,
    excludeSessionId,
    startedAt,
  );
  return Number(r?.m ?? 0);
}

/** Jour calendaire (UTC iso bornes) recoupé par une session avec palier/record déjà payé. */
export async function hasGrantedClaimsOverlappingDay(
  db: Conn,
  dayStartIso: string,
  dayEndIso: string,
): Promise<boolean> {
  const r = await db.getFirstAsync<{ c: number }>(
    `SELECT COUNT(*) AS c FROM alcohol_abstinence_claims c
     INNER JOIN alcohol_abstinence_sessions s ON s.id = c.session_id
     WHERE c.granted_gold > 0
       AND s.started_at < ?
       AND (s.status = 'active' OR s.ended_at IS NULL OR s.ended_at >= ?)`,
    dayEndIso,
    dayStartIso,
  );
  return Number(r?.c ?? 0) > 0;
}

export async function listClaimCandidateSessions(
  db: Conn,
  minUnclaimedRecordSec: number,
  limit: number,
): Promise<AlcoholAbstinenceSession[]> {
  const rows = await db.getAllAsync<Record<string, unknown>>(
    `SELECT s.* FROM alcohol_abstinence_sessions s
     WHERE s.status = 'closed' AND s.ended_at IS NOT NULL AND s.duration_sec >= ?
     ORDER BY s.ended_at DESC, s.created_at DESC
     LIMIT ?`,
    MIN_TIER_SEC,
    limit * 8,
  );
  const claimedRecords = await listClaimedRecordThresholds(db);
  const out: AlcoholAbstinenceSession[] = [];
  for (const r of rows) {
    const s = mapSession(r);
    const dur = s.durationSec ?? 0;
    const reached = tiersReached(dur);
    const claimedSteps = await listClaimedSteps(db, s.id);
    let hasUnclaimed = false;
    for (let n = 1; n <= reached; n++) {
      if (!claimedSteps.has(n)) {
        hasUnclaimed = true;
        break;
      }
    }
    const priorBest = await bestClosedDurationBefore(db, s.startedAt, s.id);
    const records = recordThresholdsCrossed(dur, priorBest).filter((t) => !claimedRecords.has(t.minutes));
    if (!hasUnclaimed && records.length === 0 && dur < minUnclaimedRecordSec) continue;
    if (!hasUnclaimed && records.length === 0) continue;
    out.push(s);
    if (out.length >= limit) break;
  }
  return out;
}

export interface SessionClaimBounds {
  claimCount: number;
  maxStep: number;
  maxRecordMinutes: number;
}

export async function getSessionClaimBounds(db: Conn, sessionId: string): Promise<SessionClaimBounds> {
  const r = await db.getFirstAsync<{ n: number; s: number | null; r: number | null }>(
    `SELECT COUNT(*) AS n,
            MAX(CASE WHEN kind = 'step' THEN step END) AS s,
            MAX(CASE WHEN kind = 'record' THEN step END) AS r
     FROM alcohol_abstinence_claims WHERE session_id = ?`,
    sessionId,
  );
  return { claimCount: Number(r?.n ?? 0), maxStep: Number(r?.s ?? 0), maxRecordMinutes: Number(r?.r ?? 0) };
}

export async function insertZeroGoldStepClaims(
  db: Conn,
  sessionId: string,
  fromStep: number,
  toStep: number,
  requestedGold: number,
  claimedAt: string,
): Promise<void> {
  if (toStep < fromStep) return;
  await db.runAsync(
    `WITH RECURSIVE n(i) AS (SELECT ? UNION ALL SELECT i + 1 FROM n WHERE i < ?)
     INSERT INTO alcohol_abstinence_claims
       (id, kind, session_id, step, requested_gold, granted_gold, ledger_key, claimed_at)
     SELECT 'aal:' || ? || ':' || i, 'step', ?, i, ?, 0, 'alcohol:abstinence:' || ? || ':step:' || i, ?
     FROM n
     WHERE i NOT IN (SELECT step FROM alcohol_abstinence_claims WHERE session_id = ? AND kind = 'step')`,
    fromStep,
    toStep,
    sessionId,
    sessionId,
    requestedGold,
    sessionId,
    claimedAt,
    sessionId,
  );
}

export async function listClaimedSteps(db: Conn, sessionId: string): Promise<Set<number>> {
  const rows = await db.getAllAsync<{ step: number }>(
    `SELECT step FROM alcohol_abstinence_claims WHERE session_id = ? AND kind = 'step'`,
    sessionId,
  );
  return new Set(rows.map((r) => Number(r.step)));
}

export async function listClaimedRecordThresholds(db: Conn): Promise<Set<number>> {
  const rows = await db.getAllAsync<{ step: number }>(
    `SELECT step FROM alcohol_abstinence_claims WHERE kind = 'record'`,
  );
  return new Set(rows.map((r) => Number(r.step)));
}

export async function insertClaim(db: Conn, claim: AlcoholAbstinenceClaim): Promise<void> {
  await db.runAsync(
    `INSERT INTO alcohol_abstinence_claims
     (id, kind, session_id, step, requested_gold, granted_gold, ledger_key, claimed_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    claim.id,
    claim.kind,
    claim.sessionId,
    claim.step,
    claim.requestedGold,
    claim.grantedGold,
    claim.ledgerKey,
    claim.claimedAt,
  );
}

export async function listClaims(db: Conn, sessionId: string): Promise<AlcoholAbstinenceClaim[]> {
  const rows = await db.getAllAsync<Record<string, unknown>>(
    `SELECT * FROM alcohol_abstinence_claims WHERE session_id = ? ORDER BY claimed_at, step`,
    sessionId,
  );
  return rows.map((r) => ({
    id: String(r.id),
    kind: String(r.kind) as 'step' | 'record',
    sessionId: String(r.session_id),
    step: Number(r.step),
    requestedGold: Number(r.requested_gold),
    grantedGold: Number(r.granted_gold),
    ledgerKey: String(r.ledger_key),
    claimedAt: String(r.claimed_at),
  }));
}

export async function listRecentAlcoholAbstinenceRewards(
  db: Conn,
  limit: number,
): Promise<AlcoholAbstinenceRewardLedgerRow[]> {
  const rows = await db.getAllAsync<{ amount: number; reason: string; created_at: string }>(
    `SELECT amount, reason, created_at FROM wallet_ledger
     WHERE resource = 'gold' AND amount > 0
       AND idempotency_key LIKE 'alcohol:abstinence:%'
     ORDER BY created_at DESC, rowid DESC LIMIT ?`,
    limit,
  );
  return rows.map((r) => ({ amount: Number(r.amount), reason: String(r.reason), createdAt: String(r.created_at) }));
}

export async function insertEvent(
  db: Conn,
  e: { id: string; kind: string; sessionId?: string | null; occurredAt: string; payload?: unknown },
): Promise<void> {
  await db.runAsync(
    `INSERT INTO alcohol_abstinence_events (id, kind, session_id, occurred_at, payload_json)
     VALUES (?, ?, ?, ?, ?)`,
    e.id,
    e.kind,
    e.sessionId ?? null,
    e.occurredAt,
    e.payload !== undefined ? JSON.stringify(e.payload) : null,
  );
}