import type { Db } from '../../data/db/client';
import * as adaptiveRepo from '../../data/db/repositories/adaptiveChallengeRepo';
import * as challengeSessionRepo from '../../data/db/repositories/challengeSessionRepo';
import * as goalRepo from '../../data/db/repositories/goalRepo';
import * as rpgRepo from '../../data/db/repositories/rpgRepo';
import { creditGoldFromLifestyleActivity, creditInserted } from '../economy/walletCreditPolicy';
import * as pornMainRepo from '../../data/db/repositories/pornMainRepo';
import type { PornMainSession, PornRewardLedgerRow } from '../../data/db/repositories/pornMainRepo';
import { createId } from '../../utils/id';
import { PORN_HABIT_CATEGORY } from '../models/adaptiveChallenge';
import type { AdaptiveChallengeAttempt, VapeChallengeFormat } from '../models/adaptiveChallenge';
import {
  MAX_STEPS_PER_CLAIM,
  PORN_RECORD_BONUS,
  PORN_STEP_GOLD,
  pornStepConfiguredGold,
  formatDuration,
  nextStepInfo,
  PORN_DEFAULT_TIER_POLICY,
  recordLedgerKey,
  recordThresholdsCrossed,
  safeElapsedSec,
  stepLabel,
  stepLedgerKey,
  stepsReachedForPolicy,
  type NextStep,
  type PornTierPolicy,
} from '../rules/pornMain';
import { displayElapsedSec } from './challengeService';
import {
  allocateSharedGoldClaim,
  utcDayEnd,
  utcDayStart,
  sharedGoldEarnedNow,
  sharedGoldRemainingToday,
  SHARED_DAILY_GOLD_CAP,
  SHARED_DAILY_GOLD_SOFT_CAP,
} from './goldDailyCap';
import { compensateLedgerKeys, compensateAndReleaseEvidence } from './economyCompensationService';
import { creditRealActionBase } from './realActionRewardService';
import { closePornAdaptiveChallengeOnConn, startPornAdaptiveChallenge } from './adaptiveChallengeService';
import { alcoholLogicalDate } from '../rules/alcohol';
import * as profileRepo from '../../data/db/repositories/profileRepo';
import { reconcilePornDays } from './habitTrackerProjectionService';

export type CravingFormat = Extract<VapeChallengeFormat, 'delay_craving' | 'breathing'>;
const CRAVING_FORMATS: readonly VapeChallengeFormat[] = ['delay_craving', 'breathing'];

export interface ClaimPreview {
  sessionId: string;
  sessionActive: boolean;
  startedAt: string;
  tierPolicy: PornTierPolicy;
  /** Fin de l'intervalle clôturé ; null pour le chrono en cours. */
  endedAt: string | null;
  confirmedSec: number;
  /** Paliers encore à valider pour cette période (tous, même au-delà du lot traité par confirmation). */
  stepsPending: number;
  /** Bonus de record réellement payables maintenant (plafond du jour déduit). */
  recordsPending: Array<{ minutes: number; gold: number }>;
  /** Or réellement créditable maintenant, plafond journalier partagé déduit. */
  creditableGold: number;
  /** Paliers qui seraient validés à 0 or (plafond atteint). */
  stepsWithoutGold: number;
  capReached: boolean;
}

export interface PornHistoryRow {
  id: string;
  startedAt: string;
  endedAt: string | null;
  durationSec: number;
  voided: boolean;
  amended: boolean;
}

export interface CravingState {
  attemptId: string;
  format: CravingFormat;
  startedAt: string;
  targetSec: number;
  elapsedSec: number;
}

export interface PornTrackerDashboard {
  nowIso: string;
  pornGoalActive: boolean;
  active: { id: string; startedAt: string; elapsedSec: number; clockAnomaly: boolean } | null;
  /** Politique de paliers du chrono actif (affichage + progression). */
  activeTierPolicy: PornTierPolicy;
  lastClosed: {
    id: string;
    startedAt: string;
    endedAt: string;
    durationSec: number;
    canUndo: boolean;
  } | null;
  recordSec: number;
  /** Meilleur intervalle déjà clôturé (hors chrono en cours). */
  bestClosedSec: number;
  /** Intervalle en cours ≥ record précédent (et record > 0). */
  currentIsRecord: boolean;
  next: NextStep | null;
  /** Périodes à confirmer : chrono en cours puis intervalles clôturés non réclamés (plus récents d'abord). */
  claims: ClaimPreview[];
  history: PornHistoryRow[];
  recentRewards: PornRewardLedgerRow[];
  recentCravings: AdaptiveChallengeAttempt[];
  craving: CravingState | null;
  legacyTimerRunning: boolean;
  dailyGoldRemaining: number;
  dailyGoldCap: number;
  goldBalance: number;
  activeClaimedSteps: Record<number, number>;
  /** Seuils record déjà validés en base (kind = record). */
  claimedRecordMinutes: number[];
}

function sessionDurationSec(s: PornMainSession, nowMs: number): { sec: number; anomaly: boolean } {
  if (s.status === 'active') return safeElapsedSec(s.startedAt, nowMs);
  if (s.status === 'closed' && s.endedAt) return safeElapsedSec(s.startedAt, Date.parse(s.endedAt));
  return { sec: 0, anomaly: false };
}

interface ClaimPlan {
  /** Paliers à traiter dans cette confirmation (au plus MAX_STEPS_PER_CLAIM, dans l'ordre). */
  steps: number[];
  stepsPendingTotal: number;
  records: Array<{ minutes: number; gold: number }>;
}

async function computeClaimPlan(
  db: Db,
  session: PornMainSession,
  durationSec: number,
  now: Date = new Date(),
): Promise<ClaimPlan> {
  const policy = session.tierPolicy;
  const claimedSteps = await pornMainRepo.listClaimedSteps(db, session.id);
  const dayStart = utcDayStart(now);
  const dayEnd = utcDayEnd(dayStart);
  const rollupSec = await pornMainRepo.totalConfirmedSecOtherSessionsUtcDay(db, dayStart, dayEnd, session.id);
  const prevGlobal = stepsReachedForPolicy(rollupSec, policy);
  const newGlobal = stepsReachedForPolicy(rollupSec + durationSec, policy);
  const claimedGlobalToday = await pornMainRepo.listClaimedStepNumbersUtcDay(db, dayStart, dayEnd);
  const steps: number[] = [];
  for (let n = prevGlobal + 1; n <= newGlobal && steps.length < MAX_STEPS_PER_CLAIM; n += 1) {
    if (claimedGlobalToday.has(n) || claimedSteps.has(n)) continue;
    steps.push(n);
  }
  const priorBest = await pornMainRepo.bestClosedDurationBefore(db, session.startedAt, session.id);
  const claimedRecords = await pornMainRepo.listClaimedRecordThresholds(db);
  const records = recordThresholdsCrossed(durationSec, priorBest).filter((t) => !claimedRecords.has(t.minutes));
  let stepsPendingTotal = 0;
  for (let n = prevGlobal + 1; n <= newGlobal; n += 1) {
    if (!claimedGlobalToday.has(n)) stepsPendingTotal += 1;
  }
  return { steps, stepsPendingTotal, records };
}

async function minUnclaimedRecordSec(db: Db): Promise<number> {
  const claimed = await pornMainRepo.listClaimedRecordThresholds(db);
  const free = PORN_RECORD_BONUS.find((t) => !claimed.has(t.minutes));
  return free ? free.minutes * 60 : Number.MAX_SAFE_INTEGER;
}

const MAX_CLAIM_PERIODS_SHOWN = 5;

async function buildClaimPreview(
  db: Db,
  session: PornMainSession,
  nowMs: number,
  earnedToday: number,
): Promise<ClaimPreview | null> {
  const d = sessionDurationSec(session, nowMs);
  if (d.anomaly) return null;
  const plan = await computeClaimPlan(db, session, d.sec, new Date(nowMs));
  const stepGold = (step: number) => pornStepConfiguredGold(step, session.tierPolicy);
  const alloc = allocateSharedGoldClaim(plan.records, plan.steps, stepGold, earnedToday);
  if (plan.stepsPendingTotal + alloc.records.length === 0) return null;
  return {
    sessionId: session.id,
    sessionActive: session.status === 'active',
    startedAt: session.startedAt,
    tierPolicy: session.tierPolicy,
    endedAt: session.status === 'active' ? null : session.endedAt,
    confirmedSec: d.sec,
    stepsPending: plan.stepsPendingTotal,
    recordsPending: alloc.records,
    creditableGold: alloc.granted,
    stepsWithoutGold: alloc.zeroGoldSteps.length,
    capReached: earnedToday >= SHARED_DAILY_GOLD_SOFT_CAP,
  };
}

export async function getPornTrackerDashboard(db: Db, now: Date = new Date()): Promise<PornTrackerDashboard> {
  const nowMs = now.getTime();
  const goal = await goalRepo.findActiveByTemplateId(db, 'porn_abstinence');
  const pornGoalActive = goal != null && goal.status !== 'archived' && goal.status !== 'paused';

  const activeRow = await pornMainRepo.getActiveSession(db);
  const lastClosedRow = await pornMainRepo.getLastClosedSession(db);
  const priorBestForActive = await pornMainRepo.bestClosedDurationSec(db, activeRow?.id ?? null);

  let active: PornTrackerDashboard['active'] = null;
  let activeSec = 0;
  if (activeRow) {
    const e = safeElapsedSec(activeRow.startedAt, nowMs);
    activeSec = e.sec;
    active = { id: activeRow.id, startedAt: activeRow.startedAt, elapsedSec: e.sec, clockAnomaly: e.anomaly };
  }

  const bestClosed = await pornMainRepo.bestClosedDurationSec(db, null);
  const recordSec = Math.max(bestClosed, activeSec);
  const currentIsRecord = active != null && !active.clockAnomaly && activeSec > 0 && activeSec > priorBestForActive;

  let activeClaimedSteps: Record<number, number> = {};
  if (activeRow) {
    const paid = await pornMainRepo.listClaims(db, activeRow.id);
    for (const c of paid) {
      if (c.kind === 'step') activeClaimedSteps[c.step] = c.grantedGold;
    }
  }

  const claims: ClaimPreview[] = [];
  const earnedToday = await sharedGoldEarnedNow(db, now);
  const claimSessions: PornMainSession[] = [];
  if (activeRow) claimSessions.push(activeRow);
  claimSessions.push(...(await pornMainRepo.listClaimCandidateSessions(db, await minUnclaimedRecordSec(db), 20)));
  for (const cs of claimSessions) {
    if (claims.length >= MAX_CLAIM_PERIODS_SHOWN) break;
    const preview = await buildClaimPreview(db, cs, nowMs, earnedToday);
    if (preview) claims.push(preview);
  }

  const history = (await pornMainRepo.listRecentSessions(db, 8)).map((s) => ({
    id: s.id,
    startedAt: s.startedAt,
    endedAt: s.endedAt,
    durationSec: s.status === 'voided' ? 0 : sessionDurationSec(s, nowMs).sec,
    voided: s.status === 'voided',
    amended: s.originalEndedAt != null,
  }));

  const attempt = await adaptiveRepo.getRunningAttempt(db, PORN_HABIT_CATEGORY);
  let craving: CravingState | null = null;
  if (attempt && CRAVING_FORMATS.includes(attempt.format) && attempt.challengeSessionId) {
    const cs = await challengeSessionRepo.getById(db, attempt.challengeSessionId);
    craving = {
      attemptId: attempt.id,
      format: attempt.format as CravingFormat,
      startedAt: attempt.startedAt,
      targetSec: attempt.targetDurationSec ?? 0,
      elapsedSec: cs ? displayElapsedSec(cs, nowMs) : 0,
    };
  }
  const recentCravings = (await adaptiveRepo.listRecentAttempts(db, PORN_HABIT_CATEGORY, 20))
    .filter((a) => CRAVING_FORMATS.includes(a.format) && a.outcome !== 'running')
    .slice(0, 5);

  return {
    nowIso: now.toISOString(),
    pornGoalActive,
    activeTierPolicy: activeRow?.tierPolicy ?? 'legacy_30m',
    active,
    lastClosed:
      !activeRow && lastClosedRow && lastClosedRow.endedAt
        ? {
            id: lastClosedRow.id,
            startedAt: lastClosedRow.startedAt,
            endedAt: lastClosedRow.endedAt,
            durationSec: lastClosedRow.durationSec ?? 0,
            canUndo: lastClosedRow.endReason === 'relapsed',
          }
        : null,
    recordSec,
    bestClosedSec: bestClosed,
    currentIsRecord,
    next:
      active && !active.clockAnomaly && activeRow
        ? nextStepInfo(activeSec, activeRow.tierPolicy)
        : null,
    claims,
    history,
    recentRewards: await pornMainRepo.listRecentPornRewards(db, 5),
    recentCravings,
    craving,
    legacyTimerRunning: await pornMainRepo.hasLegacyPornTimerRunning(db),
    dailyGoldRemaining: await sharedGoldRemainingToday(db, now),
    dailyGoldCap: SHARED_DAILY_GOLD_CAP,
    goldBalance: await rpgRepo.getGoldBalance(db),
    activeClaimedSteps,
    claimedRecordMinutes: [...(await pornMainRepo.listClaimedRecordThresholds(db))],
  };
}

export type StartMainResult =
  | { ok: true; session: PornMainSession; alreadyActive: false }
  | { ok: true; session: PornMainSession; alreadyActive: true }
  | { ok: false; code: 'legacy_timer_running' };

/** Démarrage explicite. Idempotent : un second appel renvoie la session déjà active. */
export async function startPornMainSession(
  db: Db,
  now: Date = new Date(),
  opts: { tierPolicy?: PornTierPolicy } = {},
): Promise<StartMainResult> {
  let result: StartMainResult = { ok: false, code: 'legacy_timer_running' };
  await db.withExclusiveTransactionAsync(async (tx) => {
    const existing = await pornMainRepo.getActiveSession(tx);
    if (existing) {
      result = { ok: true, session: existing, alreadyActive: true };
      return;
    }
    if (await pornMainRepo.hasLegacyPornTimerRunning(tx)) {
      result = { ok: false, code: 'legacy_timer_running' };
      return;
    }
    const id = createId('pms');
    const at = now.toISOString();
    await pornMainRepo.insertActiveSession(tx, id, at, opts.tierPolicy ?? PORN_DEFAULT_TIER_POLICY);
    await pornMainRepo.insertEvent(tx, { id: createId('pev'), kind: 'main_start', sessionId: id, occurredAt: at });
    const session = (await pornMainRepo.getSessionById(tx, id))!;
    result = { ok: true, session, alreadyActive: false };
  });
  return result;
}

export type DeclarePornRelapseResult =
  | {
      ok: true;
      sessionId: string;
      durationSec: number;
      newRecord: boolean;
      unclaimedSteps: number;
      endedAt: string;
      cravingClosed: boolean;
    }
  | { ok: false; code: 'no_active' | 'invalid_time' | 'clock_anomaly' | 'rewards_claimed' | 'craving_close_failed' };

/** Échec MÉTIER détecté au milieu d'une transaction : force le rollback commun, puis le résultat est renvoyé tel quel. */
class PornTransactionAbort<R> extends Error {
  constructor(readonly result: R) {
    super('porn_transaction_abort');
  }
}

async function reversePornSessionClaims(tx: Db, sessionId: string, reason: string, now: Date): Promise<void> {
  const claims = await pornMainRepo.listClaims(tx, sessionId);
  const keys = claims.filter((c) => c.grantedGold > 0 || c.requestedGold > 0).map((c) => c.ledgerKey);
  if (keys.length > 0) await compensateLedgerKeys(tx, keys, reason, now);
  for (const c of claims) {
    const ev = c.kind === 'step' ? stepLedgerKey(sessionId, c.step) : `porn:record:${c.step}`;
    await compensateAndReleaseEvidence(tx, ev, reason, now);
  }
  if (claims.length > 0) {
    await tx.runAsync(`DELETE FROM porn_main_claims WHERE session_id = ?`, sessionId);
  }
}

async function correctionConflictsWithClaims(
  tx: Db,
  sessionId: string,
  newDurationSec: number | null,
): Promise<boolean> {
  const b = await pornMainRepo.getSessionClaimBounds(tx, sessionId);
  if (b.claimCount === 0) return false;
  if (newDurationSec == null) return true;
  const session = await pornMainRepo.getSessionById(tx, sessionId);
  const policy = session?.tierPolicy ?? 'legacy_30m';
  return (
    b.maxStep > stepsReachedForPolicy(newDurationSec, policy) || b.maxRecordMinutes * 60 > newDurationSec
  );
}

/**
 * Cœur de « J'ai cédé », À EXÉCUTER dans une transaction exclusive déjà ouverte : clôture le chrono principal ET
 * l'envie en cours dans la même unité atomique (rollback commun), sans transaction imbriquée.
 * Seule exception : une rechute déclarée dans le passé (`endedAt`) ne clôt pas une envie démarrée après cette heure.
 */
/** Clôture volontaire d'une période d'abstinence (sans déclarer une rechute). */
export async function closePornMainVoluntary(
  db: Db,
  opts: { now?: Date } = {},
): Promise<DeclarePornRelapseResult> {
  const now = opts.now ?? new Date();
  let result: DeclarePornRelapseResult = { ok: false, code: 'no_active' };
  let endedAtIso: string | null = null;
  await db.withExclusiveTransactionAsync(async (tx) => {
    const session = await pornMainRepo.getActiveSession(tx);
    if (!session) {
      result = { ok: false, code: 'no_active' };
      return;
    }
    const e = safeElapsedSec(session.startedAt, now.getTime());
    if (e.anomaly) {
      result = { ok: false, code: 'clock_anomaly' };
      return;
    }
    const endedAt = now.toISOString();
    if (!(await pornMainRepo.closeSession(tx, session.id, endedAt, e.sec, now.toISOString(), 'voluntary'))) {
      result = { ok: false, code: 'no_active' };
      return;
    }
    await pornMainRepo.insertEvent(tx, {
      id: createId('pev'),
      kind: 'main_close_voluntary',
      sessionId: session.id,
      occurredAt: now.toISOString(),
      payload: { durationSec: e.sec, endedAt },
    });
    const priorBest = await pornMainRepo.bestClosedDurationBefore(tx, session.startedAt, session.id);
    const plan = await computeClaimPlan(tx, { ...session, status: 'closed', endedAt, durationSec: e.sec }, e.sec);
    result = {
      ok: true,
      sessionId: session.id,
      durationSec: e.sec,
      newRecord: e.sec >= 60 && e.sec > priorBest,
      unclaimedSteps: plan.stepsPendingTotal,
      endedAt,
      cravingClosed: false,
    };
    endedAtIso = endedAt;
  });
  if (result.ok && endedAtIso) {
    await reconcilePornDays(db, [await logicalDateFromIso(db, endedAtIso)]);
  }
  return result;
}

async function declarePornRelapseOnConn(tx: Db, now: Date, endedAtOpt?: Date): Promise<DeclarePornRelapseResult> {
  const session = await pornMainRepo.getActiveSession(tx);
  if (!session) return { ok: false, code: 'no_active' };
  const endMs = (endedAtOpt ?? now).getTime();
  if (!Number.isFinite(endMs) || endMs > now.getTime()) return { ok: false, code: 'invalid_time' };
  const e = safeElapsedSec(session.startedAt, endMs);
  if (e.anomaly) {
    return { ok: false, code: Date.parse(session.startedAt) > now.getTime() ? 'clock_anomaly' : 'invalid_time' };
  }
  if (endedAtOpt && (await correctionConflictsWithClaims(tx, session.id, e.sec))) {
    await reversePornSessionClaims(tx, session.id, 'Correction déclaration pornographie', now);
  }
  const endedAt = new Date(endMs).toISOString();
  if (!(await pornMainRepo.closeSession(tx, session.id, endedAt, e.sec, now.toISOString()))) {
    return { ok: false, code: 'no_active' };
  }

  let cravingClosed = false;
  let cravingAttemptId: string | null = null;
  const attempt = await adaptiveRepo.getRunningAttempt(tx, PORN_HABIT_CATEGORY);
  if (
    attempt &&
    CRAVING_FORMATS.includes(attempt.format) &&
    (endedAtOpt == null || Date.parse(attempt.startedAt) <= endMs)
  ) {
    const c = await closePornAdaptiveChallengeOnConn(tx, attempt.id, 'relapsed');
    if (!c.ok) throw new PornTransactionAbort<DeclarePornRelapseResult>({ ok: false, code: 'craving_close_failed' });
    cravingClosed = true;
    cravingAttemptId = attempt.id;
  }

  await pornMainRepo.insertEvent(tx, {
    id: createId('pev'),
    kind: 'main_close',
    sessionId: session.id,
    attemptId: cravingAttemptId,
    occurredAt: now.toISOString(),
    payload: { durationSec: e.sec, endedAt, cravingClosed },
  });
  const priorBest = await pornMainRepo.bestClosedDurationBefore(tx, session.startedAt, session.id);
  const plan = await computeClaimPlan(tx, { ...session, status: 'closed', endedAt, durationSec: e.sec }, e.sec);
  return {
    ok: true,
    sessionId: session.id,
    durationSec: e.sec,
    newRecord: e.sec >= 60 && e.sec > priorBest,
    unclaimedSteps: plan.stepsPendingTotal,
    endedAt,
    cravingClosed,
  };
}

/**
 * « J'ai cédé » : clôture l'intervalle actif (une seule fois, même en cas de double appui) et l'envie en cours,
 * atomiquement. `endedAt` permet de déclarer une heure passée ; jamais avant le début ni dans le futur.
 */
async function logicalDateFromIso(db: Db, iso: string): Promise<string> {
  const profile = await profileRepo.getProfile(db);
  return alcoholLogicalDate(new Date(iso), profile?.timezone, profile?.dayStartHour ?? 4);
}

export async function declarePornRelapse(
  db: Db,
  opts: { endedAt?: Date; now?: Date } = {},
): Promise<DeclarePornRelapseResult> {
  const now = opts.now ?? new Date();
  let result: DeclarePornRelapseResult = { ok: false, code: 'no_active' };
  let endedAtIso: string | null = null;
  try {
    await db.withExclusiveTransactionAsync(async (tx) => {
      result = await declarePornRelapseOnConn(tx, now, opts.endedAt);
      if (result.ok) endedAtIso = result.endedAt;
    });
  } catch (err) {
    if (err instanceof PornTransactionAbort) return err.result as DeclarePornRelapseResult;
    throw err;
  }
  if (endedAtIso) {
    await reconcilePornDays(db, [await logicalDateFromIso(db, endedAtIso)]);
  }
  return result;
}

export type UndoResult = { ok: true; sessionId: string } | { ok: false; code: 'nothing_to_undo' | 'active_exists' };

/**
 * Annule la dernière déclaration (erreur de manipulation) : l'intervalle reprend, rien n'est supprimé.
 * Toujours compatible avec des récompenses déjà validées : l'intervalle ne peut que s'allonger.
 */
export async function undoLastDeclaration(db: Db, now: Date = new Date()): Promise<UndoResult> {
  let result: UndoResult = { ok: false, code: 'nothing_to_undo' };
  let endedAt: string | null = null;
  await db.withExclusiveTransactionAsync(async (tx) => {
    if (await pornMainRepo.getActiveSession(tx)) {
      result = { ok: false, code: 'active_exists' };
      return;
    }
    const last = await pornMainRepo.getLastClosedSession(tx);
    if (!last || last.endReason !== 'relapsed') return;
    endedAt = last.endedAt;
    if (!(await pornMainRepo.reopenSession(tx, last.id, now.toISOString()))) return;
    await pornMainRepo.insertEvent(tx, {
      id: createId('pev'),
      kind: 'main_reopen',
      sessionId: last.id,
      occurredAt: now.toISOString(),
    });
    result = { ok: true, sessionId: last.id };
  });
  if (result.ok && endedAt) {
    await reconcilePornDays(db, [await logicalDateFromIso(db, endedAt)]);
  }
  return result;
}

export type AmendResult =
  | { ok: true; durationSec: number }
  | { ok: false; code: 'nothing_to_amend' | 'invalid_time' | 'rewards_claimed' };

/**
 * Corrige l'heure de la dernière déclaration vers un instant plus tôt. L'ancienne heure est conservée.
 * Refusée (`rewards_claimed`) si la nouvelle durée invaliderait des paliers/bonus déjà validés.
 */
export async function amendLastDeclarationTime(
  db: Db,
  newEndedAt: Date,
  now: Date = new Date(),
): Promise<AmendResult> {
  let result: AmendResult = { ok: false, code: 'nothing_to_amend' };
  let priorEndedAt: string | null = null;
  let newEndedAtIso: string | null = null;
  await db.withExclusiveTransactionAsync(async (tx) => {
    const last = await pornMainRepo.getLastClosedSession(tx);
    if (!last || !last.endedAt) return;
    priorEndedAt = last.endedAt;
    const newMs = newEndedAt.getTime();
    const e = safeElapsedSec(last.startedAt, newMs);
    if (e.anomaly || newMs >= Date.parse(last.endedAt) || newMs > now.getTime()) {
      result = { ok: false, code: 'invalid_time' };
      return;
    }
    if (await correctionConflictsWithClaims(tx, last.id, e.sec)) {
      await reversePornSessionClaims(tx, last.id, 'Correction heure pornographie', now);
    }
    const iso = new Date(newMs).toISOString();
    newEndedAtIso = iso;
    await pornMainRepo.amendSessionEnd(tx, last.id, iso, e.sec, now.toISOString());
    await pornMainRepo.insertEvent(tx, {
      id: createId('pev'),
      kind: 'main_amend',
      sessionId: last.id,
      occurredAt: now.toISOString(),
      payload: { from: last.endedAt, to: iso, durationSec: e.sec },
    });
    result = { ok: true, durationSec: e.sec };
  });
  if (result.ok && priorEndedAt && newEndedAtIso) {
    const d = await logicalDateFromIso(db, priorEndedAt);
    const newD = await logicalDateFromIso(db, newEndedAtIso);
    await reconcilePornDays(db, d === newD ? [d] : [d, newD]);
  }
  return result;
}

export type VoidResult = { ok: true } | { ok: false; code: 'not_found' | 'rewards_claimed' };

/**
 * Marque un intervalle comme erroné : exclu des records, conservé dans l'historique.
 * Refusé (`rewards_claimed`) dès qu'un palier ou bonus de cet intervalle a été validé.
 */
export async function voidPornSession(
  db: Db,
  sessionId: string,
  now: Date = new Date(),
): Promise<VoidResult> {
  let result: VoidResult = { ok: false, code: 'not_found' };
  let endedAt: string | null = null;
  await db.withExclusiveTransactionAsync(async (tx) => {
    const at = now.toISOString();
    const row = await pornMainRepo.getSessionById(tx, sessionId);
    if (row?.endedAt) endedAt = row.endedAt;
    if (await correctionConflictsWithClaims(tx, sessionId, null)) {
      await reversePornSessionClaims(tx, sessionId, 'Intervalle pornographie invalidé', now);
    }
    if (!(await pornMainRepo.voidSession(tx, sessionId, 'user_correction', at, at))) return;
    await pornMainRepo.insertEvent(tx, {
      id: createId('pev'),
      kind: 'main_void',
      sessionId,
      occurredAt: at,
    });
    result = { ok: true };
  });
  if (result.ok && endedAt) {
    await reconcilePornDays(db, [await logicalDateFromIso(db, endedAt)]);
  }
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
      /** Lignes payées (or > 0) ; les paliers à 0 or ne sont comptés que dans `stepsWithoutGold`. */
      lines: ClaimedLine[];
      stepsValidated: number;
      stepsWithoutGold: number;
      /** Paliers de cette période encore à valider (très long intervalle traité par lots). */
      stepsRemaining: number;
      recordBonuses: Array<{ minutes: number; gold: number }>;
      balance: number;
      capReached: boolean;
      message: string;
      grossGold?: number;
      debtAbsorbed?: number;
    }
  | { ok: false; code: 'not_confirmed' | 'nothing_to_claim' | 'clock_anomaly' | 'session_unavailable' };

/**
 * Confirmation explicite d'UNE période précise (`sessionId`, vérifié dans la transaction), puis crédit atomique de ses
 * paliers et bonus de record. Un palier est toujours « consommé » une fois validé (même à 0 or après plafond) :
 * relancer le chrono ou rouvrir l'app ne redonne rien. Un bonus de record n'est consommé que s'il verse de l'or.
 * Le plafond est un jour UTC (limite connue, identique aux quêtes renouvelables).
 */
export async function claimPornRewards(
  db: Db,
  opts: { confirmed: boolean; sessionId: string; now?: Date; onlyStep?: number },
): Promise<ClaimResult> {
  if (opts.confirmed !== true) return { ok: false, code: 'not_confirmed' };
  const now = opts.now ?? new Date();
  const at = now.toISOString();
  let result: ClaimResult = { ok: false, code: 'nothing_to_claim' };

  await db.withExclusiveTransactionAsync(async (tx) => {
    const session = await pornMainRepo.getSessionById(tx, opts.sessionId);
    if (!session || (session.status !== 'active' && session.status !== 'closed')) {
      result = { ok: false, code: 'session_unavailable' };
      return;
    }
    const d = sessionDurationSec(session, now.getTime());
    if (d.anomaly) {
      result = { ok: false, code: 'clock_anomaly' };
      return;
    }
    let plan = await computeClaimPlan(tx, session, d.sec, now);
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
    const stepGold = (step: number) => pornStepConfiguredGold(step, session.tierPolicy);
    const alloc = allocateSharedGoldClaim(plan.records, plan.steps, stepGold, earnedBefore);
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
        `Pornographie — nouveau record ${formatDuration(rec.minutes * 60)}`,
        key,
        at,
      );
      if (r.status === 'duplicate') continue;
      grossGold += creditInserted(r) ? r.gross : 0;
      debtAbsorbed += creditInserted(r) ? r.debtSettled : 0;
      const net = creditInserted(r) ? r.netCredited : 0;
      await pornMainRepo.insertClaim(tx, {
        id: createId('pcl'),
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
          evidenceKey: `porn:record:${rec.minutes}`,
          evidenceGroup: key,
          source: 'porn',
          actionKind: 'porn_record',
          occurredAt: at,
          skipWalletCredit: true,
          existingGold: rec.gold,
        },
        now,
      );
    }

    for (const st of alloc.paidSteps) {
      const key = stepLedgerKey(session.id, st.step);
      const r = await creditGoldFromLifestyleActivity(
        tx,
        st.gold,
        `Pornographie — palier ${stepLabel(st.step, session.tierPolicy)} confirmé`,
        key,
        at,
      );
      if (r.status === 'duplicate') continue;
      grossGold += creditInserted(r) ? r.gross : 0;
      debtAbsorbed += creditInserted(r) ? r.debtSettled : 0;
      const net = creditInserted(r) ? r.netCredited : 0;
      await pornMainRepo.insertClaim(tx, {
        id: createId('pcl'),
        kind: 'step',
        sessionId: session.id,
        step: st.step,
        requestedGold: pornStepConfiguredGold(st.step, session.tierPolicy),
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
          source: 'porn',
          actionKind: 'porn_step',
          occurredAt: at,
          skipWalletCredit: true,
          existingGold: st.gold,
        },
        now,
      );
    }

    const zero = alloc.zeroGoldSteps;
    if (zero.length > 0) {
      await pornMainRepo.insertZeroGoldStepClaims(tx, session.id, zero[0], zero[zero.length - 1], PORN_STEP_GOLD, at);
      stepsValidated += zero.length;
    }

    if (lines.length === 0 && zero.length === 0) return;
    await pornMainRepo.insertEvent(tx, {
      id: createId('pev'),
      kind: 'claim',
      sessionId: session.id,
      occurredAt: at,
      payload: {
        confirmedSec: d.sec,
        grantedGold: granted,
        stepsValidated,
        stepsWithoutGold: zero.length,
        lines,
      },
    });
    const balance = await rpgRepo.getGoldBalance(tx);
    const capReached = remainingBefore - granted <= 0;
    const stepsRemaining = Math.max(0, plan.stepsPendingTotal - stepsValidated);
    const parts: string[] = [granted > 0 ? `+${granted} or reçus` : '0 or reçu'];
    if (stepsValidated > 0) {
      parts.push(
        `${stepsValidated} palier${stepsValidated > 1 ? 's' : ''} validé${stepsValidated > 1 ? 's' : ''}` +
          (zero.length > 0 && granted > 0 ? ` (dont ${zero.length} à 0 or)` : ''),
      );
    }
    if (recordBonuses.length > 0) {
      parts.push(`bonus record ${recordBonuses.map((r) => formatDuration(r.minutes * 60)).join(', ')}`);
    }
    let message = `${parts.join(' · ')}. Solde : ${balance} or.`;
    if (capReached && granted === 0) {
      message += ' Palier validé, 0 or (plafond journalier atteint) : progression conservée, sans or de plus aujourd\'hui.';
    } else if (capReached) {
      message += ' Plafond journalier d\'or atteint.';
    }
    if (stepsRemaining > 0) {
      message += ` ${stepsRemaining} palier${stepsRemaining > 1 ? 's' : ''} restent à valider : confirme à nouveau.`;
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

export type DeclareCravingResult =
  | { ok: true; attempt: AdaptiveChallengeAttempt }
  | { ok: false; code: 'category_inactive' | 'already_running' | 'session_busy' | 'main_chrono_active' };

/** « J'ai une envie » : événement + défi adapté existant (retarder / respirer), aucun or automatique. */
export async function declareCraving(
  db: Db,
  format: CravingFormat = 'delay_craving',
  now: Date = new Date(),
): Promise<DeclareCravingResult> {
  const r = await startPornAdaptiveChallenge(db, format, {
    requireActiveGoal: false,
    onStarted: async (tx, attempt) => {
      const active = await pornMainRepo.getActiveSession(tx);
      await pornMainRepo.insertEvent(tx, {
        id: createId('pev'),
        kind: 'craving_declared',
        sessionId: active?.id ?? null,
        attemptId: attempt.id,
        occurredAt: now.toISOString(),
        payload: { format },
      });
    },
  });
  if (r.ok) return { ok: true, attempt: r.attempt };
  return { ok: false, code: r.code };
}

export type ResolveCravingResult =
  | {
      ok: true;
      outcome: 'success' | 'failure' | 'unknown';
      goldGranted: boolean;
      goldAmount: number;
      mainClosed: boolean;
      tierMessage: string | null;
    }
  | { ok: false; code: 'not_found' | 'too_early' | 'close_failed' };

/**
 * held = tenu jusqu'à la cible (impossible avant) ; gave_in = cédé (clôture aussi le chrono principal,
 * car une rechute clôt aussi le chrono) ; skip = ne pas renseigner (aucun résultat, aucun or).
 * Tout se passe dans UNE transaction exclusive qui relit l'envie : si « J'ai cédé » (ou un double appui) l'a déjà
 * clôturée en échec, la validation en réussite est refusée (`not_found`) et aucun or n'est versé.
 */
export async function resolveCraving(
  db: Db,
  attemptId: string,
  outcome: 'held' | 'gave_in' | 'skip',
  now: Date = new Date(),
): Promise<ResolveCravingResult> {
  let result: ResolveCravingResult = { ok: false, code: 'not_found' };
  await db.withExclusiveTransactionAsync(async (tx) => {
    const attempt = await adaptiveRepo.getAttemptById(tx, attemptId);
    if (!attempt || attempt.outcome !== 'running') return;

    if (outcome === 'held') {
      const cs = attempt.challengeSessionId ? await challengeSessionRepo.getById(tx, attempt.challengeSessionId) : null;
      const elapsed = cs ? displayElapsedSec(cs, now.getTime()) : 0;
      if (attempt.targetDurationSec == null || elapsed < attempt.targetDurationSec) {
        result = { ok: false, code: 'too_early' };
        return;
      }
    }

    const mode = outcome === 'held' ? 'completed' : outcome === 'gave_in' ? 'relapsed' : 'unknown';
    const closed = await closePornAdaptiveChallengeOnConn(tx, attemptId, mode);
    if (!closed.ok) {
      result = { ok: false, code: 'close_failed' };
      return;
    }

    let mainClosed = false;
    if (outcome === 'gave_in') {
      const d = await declarePornRelapseOnConn(tx, now);
      mainClosed = d.ok;
    }
    const o = closed.attempt.outcome;
    result = {
      ok: true,
      outcome: o === 'success' ? 'success' : o === 'unknown' ? 'unknown' : 'failure',
      goldGranted: closed.goldGranted,
      goldAmount: closed.goldAmount,
      mainClosed,
      tierMessage: closed.tierMessage,
    };
  });
  return result;
}
