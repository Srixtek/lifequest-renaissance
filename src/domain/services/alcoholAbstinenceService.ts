import type { Db } from '../../data/db/client';
import * as rpgRepo from '../../data/db/repositories/rpgRepo';
import { creditGoldFromLifestyleActivity, creditInserted } from '../economy/walletCreditPolicy';
import * as alcoholAbstinenceRepo from '../../data/db/repositories/alcoholAbstinenceRepo';
import type {
  AlcoholAbstinenceRewardLedgerRow,
  AlcoholAbstinenceSession,
} from '../../data/db/repositories/alcoholAbstinenceRepo';
import { createId } from '../../utils/id';
import {
  ALCOHOL_RECORD_BONUS,
  ALCOHOL_STEP_GOLD,
  MAX_STEPS_PER_CLAIM,
  formatDuration,
  nextTierInfo,
  recordLedgerKey,
  recordThresholdsCrossed,
  safeElapsedSec,
  stepLabel,
  stepLedgerKey,
  tiersReached,
  stepGold,
  type NextTier,
} from '../rules/alcoholMain';
import {
  allocateSharedGoldClaim,
  sharedGoldEarnedNow,
  sharedGoldRemainingToday,
  SHARED_DAILY_GOLD_CAP,
  SHARED_DAILY_GOLD_SOFT_CAP,
} from './goldDailyCap';
import { compensateLedgerKeys, compensateAndReleaseEvidence } from './economyCompensationService';
import { creditRealActionBase } from './realActionRewardService';

export interface ClaimPreview {
  sessionId: string;
  sessionActive: boolean;
  startedAt: string;
  endedAt: string | null;
  confirmedSec: number;
  stepsPending: number;
  recordsPending: Array<{ minutes: number; gold: number }>;
  creditableGold: number;
  stepsWithoutGold: number;
  capReached: boolean;
}

export interface AlcoholAbstinenceDashboard {
  nowIso: string;
  active: { id: string; startedAt: string; elapsedSec: number; clockAnomaly: boolean } | null;
  lastClosed: {
    id: string;
    startedAt: string;
    endedAt: string;
    durationSec: number;
    endReason: 'drank' | 'voluntary' | null;
  } | null;
  recordSec: number;
  bestClosedSec: number;
  currentIsRecord: boolean;
  next: NextTier | null;
  claims: ClaimPreview[];
  recentRewards: AlcoholAbstinenceRewardLedgerRow[];
  dailyGoldRemaining: number;
  dailyGoldCap: number;
  goldBalance: number;
  activeClaimedSteps: Record<number, number>;
}

function sessionDurationSec(s: AlcoholAbstinenceSession, nowMs: number): { sec: number; anomaly: boolean } {
  if (s.status === 'active') return safeElapsedSec(s.startedAt, nowMs);
  if (s.status === 'closed') {
    if (s.durationSec != null && s.durationSec > 0) return { sec: s.durationSec, anomaly: false };
    if (s.endedAt) return safeElapsedSec(s.startedAt, Date.parse(s.endedAt));
  }
  return { sec: 0, anomaly: false };
}

interface ClaimPlan {
  steps: number[];
  stepsPendingTotal: number;
  records: Array<{ minutes: number; gold: number }>;
}

async function computeClaimPlan(db: Db, session: AlcoholAbstinenceSession, durationSec: number): Promise<ClaimPlan> {
  const claimedSteps = await alcoholAbstinenceRepo.listClaimedSteps(db, session.id);
  const reached = tiersReached(durationSec);
  let claimedWithin = 0;
  for (const c of claimedSteps) if (c <= reached) claimedWithin += 1;
  const steps: number[] = [];
  for (let n = 1; n <= reached && steps.length < MAX_STEPS_PER_CLAIM; n += 1) {
    if (!claimedSteps.has(n)) steps.push(n);
  }
  const priorBest = await alcoholAbstinenceRepo.bestClosedDurationBefore(db, session.startedAt, session.id);
  const claimedRecords = await alcoholAbstinenceRepo.listClaimedRecordThresholds(db);
  const records = recordThresholdsCrossed(durationSec, priorBest).filter((t) => !claimedRecords.has(t.minutes));
  return { steps, stepsPendingTotal: Math.max(0, reached - claimedWithin), records };
}

async function minUnclaimedRecordSec(db: Db): Promise<number> {
  const claimed = await alcoholAbstinenceRepo.listClaimedRecordThresholds(db);
  const free = ALCOHOL_RECORD_BONUS.find((t) => !claimed.has(t.minutes));
  return free ? free.minutes * 60 : Number.MAX_SAFE_INTEGER;
}

const MAX_CLAIM_PERIODS_SHOWN = 5;

async function buildClaimPreview(
  db: Db,
  session: AlcoholAbstinenceSession,
  nowMs: number,
  earnedToday: number,
): Promise<ClaimPreview | null> {
  const d = sessionDurationSec(session, nowMs);
  if (d.anomaly) return null;
  const plan = await computeClaimPlan(db, session, d.sec);
  const alloc = allocateSharedGoldClaim(plan.records, plan.steps, ALCOHOL_STEP_GOLD, earnedToday);
  if (plan.stepsPendingTotal + alloc.records.length === 0) return null;
  return {
    sessionId: session.id,
    sessionActive: session.status === 'active',
    startedAt: session.startedAt,
    endedAt: session.status === 'active' ? null : session.endedAt,
    confirmedSec: d.sec,
    stepsPending: plan.stepsPendingTotal,
    recordsPending: alloc.records,
    creditableGold: alloc.granted,
    stepsWithoutGold: alloc.zeroGoldSteps.length,
    capReached: earnedToday >= SHARED_DAILY_GOLD_SOFT_CAP,
  };
}

export async function getAlcoholAbstinenceDashboard(db: Db, now: Date = new Date()): Promise<AlcoholAbstinenceDashboard> {
  const nowMs = now.getTime();
  const activeRow = await alcoholAbstinenceRepo.getActiveSession(db);
  const lastClosedRow = await alcoholAbstinenceRepo.getLastClosedSession(db);
  const priorBestForActive = await alcoholAbstinenceRepo.bestClosedDurationSec(db, activeRow?.id ?? null);

  let active: AlcoholAbstinenceDashboard['active'] = null;
  let activeSec = 0;
  if (activeRow) {
    const e = safeElapsedSec(activeRow.startedAt, nowMs);
    activeSec = e.sec;
    active = { id: activeRow.id, startedAt: activeRow.startedAt, elapsedSec: e.sec, clockAnomaly: e.anomaly };
  }

  const bestClosed = await alcoholAbstinenceRepo.bestClosedDurationSec(db, null);
  const recordSec = Math.max(bestClosed, activeSec);
  const currentIsRecord = active != null && !active.clockAnomaly && activeSec > 0 && activeSec > priorBestForActive;

  let activeClaimedSteps: Record<number, number> = {};
  if (activeRow) {
    const paid = await alcoholAbstinenceRepo.listClaims(db, activeRow.id);
    for (const c of paid) {
      if (c.kind === 'step') activeClaimedSteps[c.step] = c.grantedGold;
    }
  }

  const claims: ClaimPreview[] = [];
  const earnedToday = await sharedGoldEarnedNow(db, now);
  const claimSessions: AlcoholAbstinenceSession[] = [];
  if (activeRow) claimSessions.push(activeRow);
  claimSessions.push(...(await alcoholAbstinenceRepo.listClaimCandidateSessions(db, await minUnclaimedRecordSec(db), 20)));
  for (const cs of claimSessions) {
    if (claims.length >= MAX_CLAIM_PERIODS_SHOWN) break;
    const preview = await buildClaimPreview(db, cs, nowMs, earnedToday);
    if (preview) claims.push(preview);
  }

  return {
    nowIso: now.toISOString(),
    active,
    lastClosed:
      lastClosedRow && lastClosedRow.endedAt
        ? {
            id: lastClosedRow.id,
            startedAt: lastClosedRow.startedAt,
            endedAt: lastClosedRow.endedAt,
            durationSec: lastClosedRow.durationSec ?? 0,
            endReason: lastClosedRow.endReason,
          }
        : null,
    recordSec,
    bestClosedSec: bestClosed,
    currentIsRecord,
    next: active && !active.clockAnomaly ? nextTierInfo(activeSec) : null,
    claims,
    recentRewards: await alcoholAbstinenceRepo.listRecentAlcoholAbstinenceRewards(db, 5),
    dailyGoldRemaining: await sharedGoldRemainingToday(db, now),
    dailyGoldCap: SHARED_DAILY_GOLD_CAP,
    goldBalance: await rpgRepo.getGoldBalance(db),
    activeClaimedSteps,
  };
}

export type StartSessionResult =
  | { ok: true; session: AlcoholAbstinenceSession; alreadyActive: false }
  | { ok: true; session: AlcoholAbstinenceSession; alreadyActive: true };

export async function startAlcoholAbstinenceSession(db: Db, now: Date = new Date()): Promise<StartSessionResult> {
  let result: StartSessionResult = { ok: true, session: {} as AlcoholAbstinenceSession, alreadyActive: true };
  await db.withExclusiveTransactionAsync(async (tx) => {
    const existing = await alcoholAbstinenceRepo.getActiveSession(tx);
    if (existing) {
      result = { ok: true, session: existing, alreadyActive: true };
      return;
    }
    const id = createId('aas');
    const at = now.toISOString();
    await alcoholAbstinenceRepo.insertActiveSession(tx, id, at);
    await alcoholAbstinenceRepo.insertEvent(tx, { id: createId('aev'), kind: 'session_start', sessionId: id, occurredAt: at });
    const session = (await alcoholAbstinenceRepo.getSessionById(tx, id))!;
    result = { ok: true, session, alreadyActive: false };
  });
  return result;
}

export type CloseSessionResult =
  | {
      ok: true;
      sessionId: string;
      durationSec: number;
      newRecord: boolean;
      unclaimedSteps: number;
      endedAt: string;
    }
  | { ok: false; code: 'no_active' | 'clock_anomaly' };

async function closeActiveSession(
  tx: Db,
  now: Date,
  endReason: 'drank' | 'voluntary',
  endedAtOpt?: Date,
): Promise<CloseSessionResult> {
  const session = await alcoholAbstinenceRepo.getActiveSession(tx);
  if (!session) return { ok: false, code: 'no_active' };
  const endMs = (endedAtOpt ?? now).getTime();
  const e = safeElapsedSec(session.startedAt, endMs);
  if (e.anomaly) return { ok: false, code: 'clock_anomaly' };
  await reverseInvalidSessionClaims(
    tx,
    session.id,
    e.sec,
    endedAtOpt != null ? 'Consommation rétroactive' : 'Clôture abstinence alcool',
    now,
  );
  const endedAt = new Date(endMs).toISOString();
  if (!(await alcoholAbstinenceRepo.closeSession(tx, session.id, endedAt, e.sec, now.toISOString(), endReason))) {
    return { ok: false, code: 'no_active' };
  }
  await alcoholAbstinenceRepo.insertEvent(tx, {
    id: createId('aev'),
    kind: endReason === 'voluntary' ? 'close_voluntary' : 'close_drank',
    sessionId: session.id,
    occurredAt: now.toISOString(),
    payload: { durationSec: e.sec, endedAt, endReason },
  });
  const priorBest = await alcoholAbstinenceRepo.bestClosedDurationBefore(tx, session.startedAt, session.id);
  const plan = await computeClaimPlan(tx, { ...session, status: 'closed', endedAt, durationSec: e.sec }, e.sec);
  return {
    ok: true,
    sessionId: session.id,
    durationSec: e.sec,
    newRecord: e.sec >= 60 && e.sec > priorBest,
    unclaimedSteps: plan.stepsPendingTotal,
    endedAt,
  };
}

export async function closeAlcoholAbstinenceVoluntary(
  db: Db,
  opts: { now?: Date } = {},
): Promise<CloseSessionResult> {
  const now = opts.now ?? new Date();
  let result: CloseSessionResult = { ok: false, code: 'no_active' };
  await db.withExclusiveTransactionAsync(async (tx) => {
    result = await closeActiveSession(tx, now, 'voluntary');
  });
  return result;
}

/**
 * Dans une transaction déjà ouverte : clôture session active ou raccourcit une session close si la consommation
 * tombe à l'intérieur (même logique que correction vape rétroactive).
 */
export async function reconcileAbstinenceSessionsOnConsumptionInTx(
  tx: Db,
  consumedAt: Date,
  recordNow: Date,
): Promise<CloseSessionResult> {
  const consumedIso = consumedAt.toISOString();
  const consumedMs = consumedAt.getTime();
  const active = await alcoholAbstinenceRepo.getActiveSession(tx);
  if (active && consumedMs >= Date.parse(active.startedAt)) {
    return closeActiveSession(tx, recordNow, 'drank', consumedAt);
  }
  const hits = await alcoholAbstinenceRepo.listClosedSessionsContainingInstant(tx, consumedIso);
  if (hits.length === 0) return { ok: false, code: 'no_active' };
  let last: CloseSessionResult = { ok: false, code: 'no_active' };
  for (const session of hits) {
    const e = safeElapsedSec(session.startedAt, consumedAt.getTime());
    if (e.anomaly) continue;
    await reverseInvalidSessionClaims(tx, session.id, e.sec, 'Consommation rétroactive', recordNow);
    await alcoholAbstinenceRepo.amendSessionEnd(tx, session.id, consumedIso, e.sec, recordNow.toISOString());
    await tx.runAsync(`UPDATE alcohol_abstinence_sessions SET end_reason = 'drank' WHERE id = ?`, session.id);
    await alcoholAbstinenceRepo.insertEvent(tx, {
      id: createId('aev'),
      kind: 'close_drank_retro',
      sessionId: session.id,
      occurredAt: recordNow.toISOString(),
      payload: { consumedAt: consumedIso, durationSec: e.sec },
    });
    last = {
      ok: true,
      sessionId: session.id,
      durationSec: e.sec,
      newRecord: false,
      unclaimedSteps: 0,
      endedAt: consumedIso,
    };
  }
  return last;
}

/** Clôture sur `endedAt` (heure de la consommation), pas « maintenant » — trace événement à l'enregistrement. */
export async function closeAlcoholAbstinenceOnConsumption(db: Db, endedAt: Date = new Date()): Promise<CloseSessionResult> {
  let result: CloseSessionResult = { ok: false, code: 'no_active' };
  const recordAt = new Date();
  await db.withExclusiveTransactionAsync(async (tx) => {
    result = await reconcileAbstinenceSessionsOnConsumptionInTx(tx, endedAt, recordAt);
  });
  return result;
}

export type VoidResult = { ok: true } | { ok: false; code: 'not_found' | 'rewards_claimed' };

async function correctionConflictsWithClaims(tx: Db, sessionId: string, newDurationSec: number | null): Promise<boolean> {
  const b = await alcoholAbstinenceRepo.getSessionClaimBounds(tx, sessionId);
  if (b.claimCount === 0) return false;
  if (newDurationSec == null) return true;
  return b.maxStep > tiersReached(newDurationSec) || b.maxRecordMinutes * 60 > newDurationSec;
}

function abstinenceClaimStillValid(
  kind: 'step' | 'record',
  step: number,
  newDurationSec: number,
): boolean {
  if (kind === 'step') return step <= tiersReached(newDurationSec);
  return step * 60 <= newDurationSec;
}

function abstinenceClaimEvidenceKey(sessionId: string, kind: 'step' | 'record', step: number): string {
  if (kind === 'step') return stepLedgerKey(sessionId, step);
  return `alcohol_abstinence:record:${step}`;
}

/** Compense et retire uniquement les paliers/records plus longs que la nouvelle durée (pas tout le lot). */
async function reverseInvalidSessionClaims(
  tx: Db,
  sessionId: string,
  newDurationSec: number,
  reason: string,
  now: Date,
): Promise<void> {
  const claims = await alcoholAbstinenceRepo.listClaims(tx, sessionId);
  const invalid = claims.filter((c) => !abstinenceClaimStillValid(c.kind, c.step, newDurationSec));
  if (invalid.length === 0) return;
  const keys = invalid.filter((c) => c.grantedGold > 0 || c.requestedGold > 0).map((c) => c.ledgerKey);
  if (keys.length > 0) await compensateLedgerKeys(tx, keys, reason, now);
  for (const c of invalid) {
    await compensateAndReleaseEvidence(tx, abstinenceClaimEvidenceKey(sessionId, c.kind, c.step), reason, now);
    await tx.runAsync(`DELETE FROM alcohol_abstinence_claims WHERE id = ?`, c.id);
  }
}

async function reverseSessionClaims(tx: Db, sessionId: string, reason: string, now: Date): Promise<void> {
  const claims = await alcoholAbstinenceRepo.listClaims(tx, sessionId);
  const keys = claims.filter((c) => c.grantedGold > 0 || c.requestedGold > 0).map((c) => c.ledgerKey);
  if (keys.length > 0) await compensateLedgerKeys(tx, keys, reason, now);
  for (const c of claims) {
    await compensateAndReleaseEvidence(tx, abstinenceClaimEvidenceKey(sessionId, c.kind, c.step), reason, now);
  }
  if (claims.length > 0) {
    await tx.runAsync(`DELETE FROM alcohol_abstinence_claims WHERE session_id = ?`, sessionId);
  }
}

export async function voidAlcoholAbstinenceSession(
  db: Db,
  sessionId: string,
  now: Date = new Date(),
): Promise<VoidResult> {
  let result: VoidResult = { ok: false, code: 'not_found' };
  await db.withExclusiveTransactionAsync(async (tx) => {
    const at = now.toISOString();
    const row = await alcoholAbstinenceRepo.getSessionById(tx, sessionId);
    if (!row) return;
    if (await correctionConflictsWithClaims(tx, sessionId, null)) {
      await reverseSessionClaims(tx, sessionId, 'Intervalle abstinence alcool invalidé', now);
    }
    if (!(await alcoholAbstinenceRepo.voidSession(tx, sessionId, 'user_correction', at, at))) return;
    await alcoholAbstinenceRepo.insertEvent(tx, {
      id: createId('aev'),
      kind: 'session_void',
      sessionId,
      occurredAt: at,
    });
    result = { ok: true };
  });
  return result;
}

export interface ClaimedLine {
  kind: 'step' | 'record';
  step: number;
  grantedGold: number;
}

export type ClaimResult =
  | {
      ok: true;
      sessionId: string;
      grantedGold: number;
      lines: ClaimedLine[];
      stepsValidated: number;
      stepsWithoutGold: number;
      stepsRemaining: number;
      recordBonuses: Array<{ minutes: number; gold: number }>;
      balance: number;
      capReached: boolean;
      message: string;
      grossGold?: number;
      debtAbsorbed?: number;
    }
  | { ok: false; code: 'not_confirmed' | 'nothing_to_claim' | 'clock_anomaly' | 'session_unavailable' };

export async function claimAlcoholAbstinenceRewards(
  db: Db,
  opts: { confirmed: boolean; sessionId: string; now?: Date; onlyStep?: number },
): Promise<ClaimResult> {
  if (opts.confirmed !== true) return { ok: false, code: 'not_confirmed' };
  const now = opts.now ?? new Date();
  const at = now.toISOString();
  let result: ClaimResult = { ok: false, code: 'nothing_to_claim' };

  await db.withExclusiveTransactionAsync(async (tx) => {
    const session = await alcoholAbstinenceRepo.getSessionById(tx, opts.sessionId);
    if (!session || (session.status !== 'active' && session.status !== 'closed')) {
      result = { ok: false, code: 'session_unavailable' };
      return;
    }
    const d = sessionDurationSec(session, now.getTime());
    if (d.anomaly) {
      result = { ok: false, code: 'clock_anomaly' };
      return;
    }
    let plan = await computeClaimPlan(tx, session, d.sec);
    if (opts.onlyStep != null) {
      const step = Math.floor(opts.onlyStep);
      if (!plan.steps.includes(step)) {
        plan = { ...plan, steps: [], records: [] };
      } else {
        plan = { ...plan, steps: [step], records: [] };
      }
    }
    const earnedBefore = await sharedGoldEarnedNow(tx, now);
    const remainingBefore = Math.max(0, SHARED_DAILY_GOLD_SOFT_CAP - earnedBefore);
    const alloc = allocateSharedGoldClaim(plan.records, plan.steps, ALCOHOL_STEP_GOLD, earnedBefore);
    if (plan.steps.length + alloc.records.length === 0) return;

    const requestedRecord = new Map(plan.records.map((r) => [r.minutes, r.gold]));
    const lines: ClaimedLine[] = [];
    const recordBonuses: Array<{ minutes: number; gold: number }> = [];
    let granted = 0;
    let grossGold = 0;
    let debtAbsorbed = 0;
    let stepsValidated = 0;

    for (const rec of alloc.records) {
      const key = recordLedgerKey(rec.minutes);
      const r = await creditGoldFromLifestyleActivity(
        tx,
        rec.gold,
        `Alcool — abstinence, record ${formatDuration(rec.minutes * 60)}`,
        key,
        at,
      );
      if (r.status === 'duplicate') continue;
      grossGold += creditInserted(r) ? r.gross : 0;
      debtAbsorbed += creditInserted(r) ? r.debtSettled : 0;
      const net = creditInserted(r) ? r.netCredited : 0;
      await alcoholAbstinenceRepo.insertClaim(tx, {
        id: createId('aal'),
        kind: 'record',
        sessionId: session.id,
        step: rec.minutes,
        requestedGold: requestedRecord.get(rec.minutes) ?? rec.gold,
        grantedGold: net,
        ledgerKey: key,
        claimedAt: at,
      });
      granted += net;
      lines.push({ kind: 'record', step: rec.minutes, grantedGold: net });
      recordBonuses.push({ minutes: rec.minutes, gold: net });
      await creditRealActionBase(
        tx,
        {
          evidenceKey: `alcohol_abstinence:record:${rec.minutes}`,
          evidenceGroup: key,
          source: 'alcohol_abstinence',
          actionKind: 'alcohol_abstinence_record',
          occurredAt: at,
          skipWalletCredit: true,
          existingGold: rec.gold,
        },
        now,
      );
    }

    for (const st of alloc.paidSteps) {
      const key = stepLedgerKey(session.id, st.step);
      const reqGold = stepGold(st.step);
      const r = await creditGoldFromLifestyleActivity(
        tx,
        st.gold,
        `Alcool — abstinence, palier ${stepLabel(st.step)}`,
        key,
        at,
      );
      if (r.status === 'duplicate') continue;
      grossGold += creditInserted(r) ? r.gross : 0;
      debtAbsorbed += creditInserted(r) ? r.debtSettled : 0;
      const net = creditInserted(r) ? r.netCredited : 0;
      await alcoholAbstinenceRepo.insertClaim(tx, {
        id: createId('aal'),
        kind: 'step',
        sessionId: session.id,
        step: st.step,
        requestedGold: reqGold,
        grantedGold: net,
        ledgerKey: key,
        claimedAt: at,
      });
      granted += net;
      stepsValidated += 1;
      lines.push({ kind: 'step', step: st.step, grantedGold: net });
      await creditRealActionBase(
        tx,
        {
          evidenceKey: key,
          evidenceGroup: key,
          source: 'alcohol_abstinence',
          actionKind: 'alcohol_abstinence_step',
          occurredAt: at,
          skipWalletCredit: true,
          existingGold: st.gold,
        },
        now,
      );
    }

    const zero = alloc.zeroGoldSteps;
    if (zero.length > 0) {
      await alcoholAbstinenceRepo.insertZeroGoldStepClaims(tx, session.id, zero[0]!, zero[zero.length - 1]!, ALCOHOL_STEP_GOLD, at);
      stepsValidated += zero.length;
    }

    if (lines.length === 0 && zero.length === 0) return;
    await alcoholAbstinenceRepo.insertEvent(tx, {
      id: createId('aev'),
      kind: 'claim',
      sessionId: session.id,
      occurredAt: at,
      payload: { grantedGold: granted, stepsValidated, stepsWithoutGold: zero.length, lines },
    });
    const balance = await rpgRepo.getGoldBalance(tx);
    const capReached = remainingBefore - granted <= 0;
    const stepsRemaining = Math.max(0, plan.stepsPendingTotal - stepsValidated);
    const parts: string[] = [granted > 0 ? `+${granted} or reçus` : '0 or reçu'];
    if (stepsValidated > 0) {
      parts.push(`${stepsValidated} palier${stepsValidated > 1 ? 's' : ''} validé${stepsValidated > 1 ? 's' : ''}`);
    }
    if (recordBonuses.length > 0) {
      parts.push(`bonus record ${recordBonuses.map((r) => formatDuration(r.minutes * 60)).join(', ')}`);
    }
    let message = `${parts.join(' · ')}. Solde : ${balance} or.`;
    if (capReached && granted === 0) {
      message += ' Palier validé, 0 or (plafond journalier atteint).';
    }
    result = {
      ok: true,
      sessionId: session.id,
      grantedGold: granted,
      lines,
      stepsValidated,
      stepsWithoutGold: zero.length,
      stepsRemaining,
      recordBonuses,
      balance,
      capReached,
      message,
      grossGold: grossGold > 0 ? grossGold : granted > 0 ? granted : undefined,
      debtAbsorbed: debtAbsorbed > 0 ? debtAbsorbed : undefined,
    };
  });
  return result;
}