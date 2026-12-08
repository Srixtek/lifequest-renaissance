import type { Db } from '../../data/db/client';
import * as adaptiveRepo from '../../data/db/repositories/adaptiveChallengeRepo';
import * as goalRepo from '../../data/db/repositories/goalRepo';
import * as rpgRepo from '../../data/db/repositories/rpgRepo';
import { creditGoldFromLifestyleActivity, creditInserted } from '../economy/walletCreditPolicy';
import {
  VAPE_BREATHING_SECONDS,
  VAPE_TIER_COUNT,
  VAPE_TIER_GOLD_REWARD,
  delayMinutesForTier,
  highestRecordMilestoneMinutes,
  intervalMinutesForTier,
  nextTierObjectiveMinutes,
  vapeChallengeDef,
} from '../content/vapeChallengeDefs';
import type {
  AdaptiveChallengeAttempt,
  AdaptiveChallengeRecord,
  AdaptiveChallengeState,
  VapeChallengeFormat,
  VapeTierTrack,
} from '../models/adaptiveChallenge';
import { PORN_HABIT_CATEGORY, VAPE_HABIT_CATEGORY } from '../models/adaptiveChallenge';
import { informedOutcomesFromAttempts, suggestTierIndex } from '../rules/adaptiveTier';
import {
  closeChallengeSessionOnConn,
  completeVapeChallengeOnConn,
  interruptVapeChallengeOnConn,
  startChallengeSessionOnConn,
} from './challengeService';
import { nowIso } from '../rules/dates';
import { createId } from '../../utils/id';
import { recordBreathingSessionOnConn } from './vapeBreathingSession';
import * as vapeMainRepo from '../../data/db/repositories/vapeMainRepo';
import * as pornMainRepo from '../../data/db/repositories/pornMainRepo';
import { sharedGoldGrantForConfigured } from './goldDailyCap';

export type StartAdaptiveResult =
  | { ok: true; attempt: AdaptiveChallengeAttempt }
  | { ok: false; code: 'category_inactive' | 'already_running' | 'session_busy' | 'main_chrono_active' };

export type CloseAdaptiveResult =
  | {
      ok: true;
      attempt: AdaptiveChallengeAttempt;
      tierMessage: string | null;
      goldGranted: boolean;
      /** Or réellement crédité (peut être inférieur à la récompense nominale si le plafond du jour approche). */
      goldAmount: number;
    }
  | { ok: false; code: 'not_running' | 'not_found' | 'already_closed' | 'session_error' };

export interface VapeAdaptiveDashboard {
  vapeActive: boolean;
  state: AdaptiveChallengeState;
  running: AdaptiveChallengeAttempt | null;
  recommended: VapeChallengeFormat[];
  nextTierMinutes: number | null;
  nextIntervalTierMinutes: number | null;
  record: AdaptiveChallengeRecord | null;
  history: AdaptiveChallengeAttempt[];
}

function tierIndexForFormat(state: AdaptiveChallengeState, format: VapeChallengeFormat): number {
  if (format === 'interval') return state.tierIndexInterval;
  if (format === 'delay_craving') return state.tierIndex;
  return 0;
}

function targetSecForFormat(format: VapeChallengeFormat, tierIndex: number): number | null {
  if (format === 'delay_craving') return delayMinutesForTier(tierIndex) * 60;
  if (format === 'breathing') return VAPE_BREATHING_SECONDS;
  if (format === 'interval') return intervalMinutesForTier(tierIndex) * 60;
  return null;
}

function tierTrackForFormat(format: VapeChallengeFormat): VapeTierTrack | null {
  if (format === 'delay_craving') return 'delay';
  if (format === 'interval') return 'interval';
  return null;
}

async function vapeGoalActive(db: Db): Promise<boolean> {
  const g = await goalRepo.findActiveByTemplateId(db, 'vape_sessions');
  return g != null && g.status !== 'archived' && g.status !== 'paused';
}

export async function getVapeAdaptiveDashboard(db: Db): Promise<VapeAdaptiveDashboard> {
  const vapeActive = await vapeGoalActive(db);
  const state = await adaptiveRepo.getOrInitState(db, VAPE_HABIT_CATEGORY);
  const running = await adaptiveRepo.getRunningAttempt(db, VAPE_HABIT_CATEGORY);
  const record = await adaptiveRepo.getRecord(db, VAPE_HABIT_CATEGORY, 'record');
  const history = await adaptiveRepo.listRecentAttempts(db, VAPE_HABIT_CATEGORY, 10);
  const recommended: VapeChallengeFormat[] = vapeActive
    ? ['delay_craving', 'breathing', 'interval', 'record']
    : [];
  const nextInterval = state.tierIndexInterval + 1;
  return {
    vapeActive,
    state,
    running,
    recommended,
    nextTierMinutes: nextTierObjectiveMinutes(state.tierIndex),
    nextIntervalTierMinutes:
      nextInterval < VAPE_TIER_COUNT ? intervalMinutesForTier(nextInterval) : null,
    record,
    history,
  };
}

export async function setManualVapeTier(
  db: Db,
  track: VapeTierTrack,
  tierIndex: number,
): Promise<AdaptiveChallengeState> {
  const clamped = Math.max(0, Math.min(tierIndex, VAPE_TIER_COUNT - 1));
  const now = nowIso();
  await db.withExclusiveTransactionAsync(async (tx) => {
    await adaptiveRepo.getOrInitState(tx, VAPE_HABIT_CATEGORY);
    if (track === 'delay') {
      await adaptiveRepo.updateStateTier(tx, VAPE_HABIT_CATEGORY, clamped, true, now);
    } else {
      await adaptiveRepo.updateStateIntervalTier(tx, VAPE_HABIT_CATEGORY, clamped, true, now);
    }
  });
  return adaptiveRepo.getOrInitState(db, VAPE_HABIT_CATEGORY);
}

export async function resumeAutoVapeTier(db: Db, track: VapeTierTrack): Promise<AdaptiveChallengeState> {
  const now = nowIso();
  await db.withExclusiveTransactionAsync(async (tx) => {
    await adaptiveRepo.getOrInitState(tx, VAPE_HABIT_CATEGORY);
    await adaptiveRepo.resumeAutoTier(tx, VAPE_HABIT_CATEGORY, track, now);
  });
  return adaptiveRepo.getOrInitState(db, VAPE_HABIT_CATEGORY);
}

export interface StartAdaptiveOptions {
  /** Appelé dans la même transaction que l'insertion de la tentative. */
  onStarted?: (tx: Db, attempt: AdaptiveChallengeAttempt) => Promise<void>;
  /** Par défaut l'habitude Vape doit être active ; le tracker vape fonctionne aussi sans objectif. */
  requireActiveGoal?: boolean;
}

export async function startVapeAdaptiveChallenge(
  db: Db,
  format: VapeChallengeFormat,
  opts?: StartAdaptiveOptions,
): Promise<StartAdaptiveResult> {
  let result: StartAdaptiveResult = { ok: false, code: 'category_inactive' };
  await db.withExclusiveTransactionAsync(async (tx) => {
    if (opts?.requireActiveGoal !== false && !(await vapeGoalActive(tx))) {
      result = { ok: false, code: 'category_inactive' };
      return;
    }
    const running = await adaptiveRepo.getRunningAttempt(tx, VAPE_HABIT_CATEGORY);
    if (running) {
      result = { ok: false, code: 'already_running' };
      return;
    }
    if (format === 'record' || format === 'interval') {
      if (await vapeMainRepo.getActiveSession(tx)) {
        result = { ok: false, code: 'main_chrono_active' };
        return;
      }
    }
    const state = await adaptiveRepo.getOrInitState(tx, VAPE_HABIT_CATEGORY);
    const tierSnap = tierIndexForFormat(state, format);
    const now = nowIso();
    const targetSec = targetSecForFormat(format, tierSnap);
    const sessionRes = await startChallengeSessionOnConn(tx, 'no_vape', targetSec);
    if (!sessionRes.ok) {
      result = { ok: false, code: 'session_busy' };
      return;
    }
    const attempt: AdaptiveChallengeAttempt = {
      id: createId('avad'),
      habitCategory: VAPE_HABIT_CATEGORY,
      format,
      tierIndex: tierSnap,
      outcome: 'running',
      challengeSessionId: sessionRes.session.id,
      copingSessionId: null,
      targetDurationSec: targetSec,
      declaredDurationSec: null,
      startedAt: now,
      endedAt: null,
      createdAt: now,
      updatedAt: now,
    };
    await adaptiveRepo.insertAttempt(tx, attempt);
    if (opts?.onStarted) await opts.onStarted(tx, attempt);
    result = { ok: true, attempt };
  });
  return result;
}

async function applyTierAfterClose(
  tx: Db,
  attempt: AdaptiveChallengeAttempt,
): Promise<string | null> {
  const track = tierTrackForFormat(attempt.format);
  if (!track || attempt.format === 'breathing' || attempt.format === 'record') return null;
  const state = await adaptiveRepo.getOrInitState(tx, VAPE_HABIT_CATEGORY);
  const manual = track === 'delay' ? state.tierManual : state.tierManualInterval;
  if (manual) return null;
  const currentTier = track === 'delay' ? state.tierIndex : state.tierIndexInterval;
  const raw = await adaptiveRepo.listInformedOutcomesForFormat(
    tx,
    VAPE_HABIT_CATEGORY,
    attempt.format,
    12,
  );
  const informed = informedOutcomesFromAttempts(raw);
  const suggestion = suggestTierIndex(currentTier, informed, VAPE_TIER_COUNT - 1);
  const now = nowIso();
  if (suggestion.tierIndex !== currentTier) {
    if (track === 'delay') {
      await adaptiveRepo.updateStateTier(tx, VAPE_HABIT_CATEGORY, suggestion.tierIndex, false, now);
    } else {
      await adaptiveRepo.updateStateIntervalTier(tx, VAPE_HABIT_CATEGORY, suggestion.tierIndex, false, now);
    }
  }
  return suggestion.adjusted ? suggestion.message : null;
}

async function maybeGrantTierGold(
  tx: Db,
  attempt: AdaptiveChallengeAttempt,
  success: boolean,
  now: Date,
): Promise<number> {
  if (!success) return 0;
  const track = tierTrackForFormat(attempt.format);
  if (!track) return 0;
  const key = `adaptive:vape:${attempt.format}:tier:${attempt.tierIndex}:gold`;
  const amount = await sharedGoldGrantForConfigured(tx, now, VAPE_TIER_GOLD_REWARD);
  if (amount <= 0) return 0;
  const r = await rpgRepo.addGold(
    tx,
    amount,
    `Palier vape (${attempt.format}) ${attempt.tierIndex + 1} confirmé`,
    key,
  );
  return r === 'inserted' ? amount : 0;
}

async function maybeGrantRecordMilestoneGold(tx: Db, durationSec: number, now: Date): Promise<number> {
  const milestone = highestRecordMilestoneMinutes(durationSec);
  if (milestone == null) return 0;
  const key = `adaptive:vape:record:milestone:${milestone}:gold`;
  const amount = await sharedGoldGrantForConfigured(tx, now, VAPE_TIER_GOLD_REWARD);
  if (amount <= 0) return 0;
  const r = await rpgRepo.addGold(
    tx,
    amount,
    `Record vape — palier ${milestone} min`,
    key,
  );
  return r === 'inserted' ? amount : 0;
}

function successFromSession(
  format: VapeChallengeFormat,
  durationSec: number,
  targetSec: number | null,
  completed: boolean,
  mode: 'completed' | 'vaped' | 'unknown',
  breathingCompleted: boolean,
): boolean {
  if (mode !== 'completed') return false;
  if (!completed) return false;
  if (format === 'breathing') {
    return breathingCompleted && durationSec >= VAPE_BREATHING_SECONDS;
  }
  if (format === 'record') {
    return highestRecordMilestoneMinutes(durationSec) != null;
  }
  if (targetSec == null || targetSec < 1) return false;
  return durationSec >= targetSec;
}

/**
 * Clôture d'une tentative DANS une transaction déjà ouverte par l'appelant (aucune transaction imbriquée).
 * Permet de clôturer chrono principal et envie dans la même unité atomique.
 */
export async function closeVapeAdaptiveChallengeOnConn(
  tx: Db,
  attemptId: string,
  mode: 'completed' | 'vaped' | 'unknown',
): Promise<CloseAdaptiveResult> {
  const attempt = await adaptiveRepo.getAttemptById(tx, attemptId);
  if (!attempt || attempt.outcome !== 'running') {
    return { ok: false, code: attempt ? 'already_closed' : 'not_found' };
  }
  if (!attempt.challengeSessionId) {
    return { ok: false, code: 'session_error' };
  }
  const sessionClose =
    mode === 'vaped'
      ? await interruptVapeChallengeOnConn(tx, attempt.challengeSessionId)
      : mode === 'completed'
        ? await completeVapeChallengeOnConn(tx, attempt.challengeSessionId)
        : await closeChallengeSessionOnConn(tx, attempt.challengeSessionId, 'interrupted');

  if (!sessionClose.ok) {
    return { ok: false, code: 'session_error' };
  }
  const durationSec = Math.max(0, sessionClose.session.durationSec);
  const completed = sessionClose.session.state === 'completed';
  let breathingCompleted = false;
  let copingSessionId: string | null = null;

  if (attempt.format === 'breathing') {
    const breathDone = mode === 'completed' && completed && durationSec >= VAPE_BREATHING_SECONDS;
    const cope = await recordBreathingSessionOnConn(
      tx,
      breathDone ? VAPE_BREATHING_SECONDS : durationSec,
      breathDone,
      { vapeAttemptId: attemptId },
    );
    copingSessionId = cope.copingSessionId;
    breathingCompleted = breathDone;
    await adaptiveRepo.setAttemptCopingSessionId(tx, attemptId, copingSessionId);
  }

  const success =
    mode === 'unknown'
      ? false
      : successFromSession(
          attempt.format,
          durationSec,
          attempt.targetDurationSec,
          completed,
          mode,
          breathingCompleted,
        );
  const outcome =
    mode === 'unknown' ? 'unknown' : attempt.format === 'record' && mode === 'vaped' ? 'failure' : success
      ? 'success'
      : 'failure';
  const ended = nowIso();
  const closed = await adaptiveRepo.closeAttempt(tx, attemptId, {
    outcome,
    declaredDurationSec: durationSec,
    endedAt: ended,
    updatedAt: ended,
  });
  if (!closed) {
    return { ok: false, code: 'already_closed' };
  }

  const mayUpdateRecord =
    durationSec > 0 &&
    mode !== 'unknown' &&
    (attempt.format === 'record'
      ? mode === 'completed' || mode === 'vaped'
      : success && attempt.format === 'interval');
  if (mayUpdateRecord) {
    await adaptiveRepo.upsertRecordIfBetter(tx, {
      habitCategory: VAPE_HABIT_CATEGORY,
      format: attempt.format === 'record' ? 'record' : 'interval',
      bestDurationSec: durationSec,
      attemptId,
      achievedAt: ended,
    });
  }

  const updated = (await adaptiveRepo.getAttemptById(tx, attemptId))!;
  const tierMessage = await applyTierAfterClose(tx, updated);
  const grantAt = new Date(ended);
  let goldAmount = 0;
  if (attempt.format === 'record' && mode !== 'unknown') {
    goldAmount = await maybeGrantRecordMilestoneGold(tx, durationSec, grantAt);
  } else if (attempt.format !== 'record') {
    goldAmount = await maybeGrantTierGold(tx, updated, success, grantAt);
  }
  return { ok: true, attempt: updated, tierMessage, goldGranted: goldAmount > 0, goldAmount };
}

export async function closeVapeAdaptiveChallenge(
  db: Db,
  attemptId: string,
  mode: 'completed' | 'vaped' | 'unknown',
): Promise<CloseAdaptiveResult> {
  let result: CloseAdaptiveResult = { ok: false, code: 'not_found' };
  await db.withExclusiveTransactionAsync(async (tx) => {
    result = await closeVapeAdaptiveChallengeOnConn(tx, attemptId, mode);
  });
  return result;
}

export function formatDefLabel(format: VapeChallengeFormat): string {
  return vapeChallengeDef(format).title;
}

// ───────────────────────── Pornographie (catégorie C) — miroir vape ─────────────────────────

async function pornGoalActive(db: Db): Promise<boolean> {
  const g = await goalRepo.findActiveByTemplateId(db, 'porn_abstinence');
  return g != null && g.status !== 'archived' && g.status !== 'paused';
}

export async function startPornAdaptiveChallenge(
  db: Db,
  format: VapeChallengeFormat,
  opts?: StartAdaptiveOptions,
): Promise<StartAdaptiveResult> {
  let result: StartAdaptiveResult = { ok: false, code: 'category_inactive' };
  await db.withExclusiveTransactionAsync(async (tx) => {
    if (opts?.requireActiveGoal !== false && !(await pornGoalActive(tx))) {
      result = { ok: false, code: 'category_inactive' };
      return;
    }
    const running = await adaptiveRepo.getRunningAttempt(tx, PORN_HABIT_CATEGORY);
    if (running) {
      result = { ok: false, code: 'already_running' };
      return;
    }
    if (format === 'record' || format === 'interval') {
      if (await pornMainRepo.getActiveSession(tx)) {
        result = { ok: false, code: 'main_chrono_active' };
        return;
      }
    }
    const state = await adaptiveRepo.getOrInitState(tx, PORN_HABIT_CATEGORY);
    const tierSnap = tierIndexForFormat(state, format);
    const now = nowIso();
    const targetSec = targetSecForFormat(format, tierSnap);
    const sessionRes = await startChallengeSessionOnConn(tx, 'no_porn', targetSec);
    if (!sessionRes.ok) {
      result = { ok: false, code: 'session_busy' };
      return;
    }
    const attempt: AdaptiveChallengeAttempt = {
      id: createId('avad'),
      habitCategory: PORN_HABIT_CATEGORY,
      format,
      tierIndex: tierSnap,
      outcome: 'running',
      challengeSessionId: sessionRes.session.id,
      copingSessionId: null,
      targetDurationSec: targetSec,
      declaredDurationSec: null,
      startedAt: now,
      endedAt: null,
      createdAt: now,
      updatedAt: now,
    };
    await adaptiveRepo.insertAttempt(tx, attempt);
    if (opts?.onStarted) await opts.onStarted(tx, attempt);
    result = { ok: true, attempt };
  });
  return result;
}

async function applyPornTierAfterClose(tx: Db, attempt: AdaptiveChallengeAttempt): Promise<string | null> {
  const track = tierTrackForFormat(attempt.format);
  if (!track || attempt.format === 'breathing' || attempt.format === 'record') return null;
  const state = await adaptiveRepo.getOrInitState(tx, PORN_HABIT_CATEGORY);
  const manual = track === 'delay' ? state.tierManual : state.tierManualInterval;
  if (manual) return null;
  const currentTier = track === 'delay' ? state.tierIndex : state.tierIndexInterval;
  const raw = await adaptiveRepo.listInformedOutcomesForFormat(tx, PORN_HABIT_CATEGORY, attempt.format, 12);
  const informed = informedOutcomesFromAttempts(raw);
  const suggestion = suggestTierIndex(currentTier, informed, VAPE_TIER_COUNT - 1);
  const now = nowIso();
  if (suggestion.tierIndex !== currentTier) {
    if (track === 'delay') {
      await adaptiveRepo.updateStateTier(tx, PORN_HABIT_CATEGORY, suggestion.tierIndex, false, now);
    } else {
      await adaptiveRepo.updateStateIntervalTier(tx, PORN_HABIT_CATEGORY, suggestion.tierIndex, false, now);
    }
  }
  return suggestion.adjusted ? suggestion.message : null;
}

async function maybeGrantPornTierGold(
  tx: Db,
  attempt: AdaptiveChallengeAttempt,
  success: boolean,
  now: Date,
): Promise<number> {
  if (!success) return 0;
  const track = tierTrackForFormat(attempt.format);
  if (!track) return 0;
  const key = `adaptive:porn:${attempt.format}:tier:${attempt.tierIndex}:gold`;
  const amount = await sharedGoldGrantForConfigured(tx, now, VAPE_TIER_GOLD_REWARD);
  if (amount <= 0) return 0;
  const r = await creditGoldFromLifestyleActivity(
    tx,
    amount,
    `Palier pornographie (${attempt.format}) ${attempt.tierIndex + 1} confirmé`,
    key,
  );
  return creditInserted(r) ? r.netCredited : 0;
}

async function maybeGrantPornRecordMilestoneGold(tx: Db, durationSec: number, now: Date): Promise<number> {
  const milestone = highestRecordMilestoneMinutes(durationSec);
  if (milestone == null) return 0;
  const key = `adaptive:porn:record:milestone:${milestone}:gold`;
  const amount = await sharedGoldGrantForConfigured(tx, now, VAPE_TIER_GOLD_REWARD);
  if (amount <= 0) return 0;
  const r = await creditGoldFromLifestyleActivity(tx, amount, `Record pornographie — palier ${milestone} min`, key);
  return creditInserted(r) ? r.netCredited : 0;
}

/** Clôture d'une envie / défi court pornographie dans une transaction déjà ouverte. */
export async function closePornAdaptiveChallengeOnConn(
  tx: Db,
  attemptId: string,
  mode: 'completed' | 'relapsed' | 'unknown',
): Promise<CloseAdaptiveResult> {
  const attempt = await adaptiveRepo.getAttemptById(tx, attemptId);
  if (!attempt || attempt.habitCategory !== PORN_HABIT_CATEGORY || attempt.outcome !== 'running') {
    return { ok: false, code: attempt ? 'already_closed' : 'not_found' };
  }
  if (!attempt.challengeSessionId) {
    return { ok: false, code: 'session_error' };
  }
  const sessionMode = mode === 'relapsed' ? 'vaped' : mode;
  const sessionClose =
    sessionMode === 'vaped'
      ? await interruptVapeChallengeOnConn(tx, attempt.challengeSessionId)
      : sessionMode === 'completed'
        ? await completeVapeChallengeOnConn(tx, attempt.challengeSessionId)
        : await closeChallengeSessionOnConn(tx, attempt.challengeSessionId, 'interrupted');

  if (!sessionClose.ok) {
    return { ok: false, code: 'session_error' };
  }
  const durationSec = Math.max(0, sessionClose.session.durationSec);
  const completed = sessionClose.session.state === 'completed';
  let breathingCompleted = false;
  let copingSessionId: string | null = null;

  if (attempt.format === 'breathing') {
    const breathDone = mode === 'completed' && completed && durationSec >= VAPE_BREATHING_SECONDS;
    const cope = await recordBreathingSessionOnConn(tx, breathDone ? VAPE_BREATHING_SECONDS : durationSec, breathDone, {
      vapeAttemptId: attemptId,
    });
    copingSessionId = cope.copingSessionId;
    breathingCompleted = breathDone;
    await adaptiveRepo.setAttemptCopingSessionId(tx, attemptId, copingSessionId);
  }

  const success =
    mode === 'unknown'
      ? false
      : successFromSession(
          attempt.format,
          durationSec,
          attempt.targetDurationSec,
          completed,
          sessionMode,
          breathingCompleted,
        );
  const outcome =
    mode === 'unknown'
      ? 'unknown'
      : attempt.format === 'record' && mode === 'relapsed'
        ? 'failure'
        : success
          ? 'success'
          : 'failure';
  const ended = nowIso();
  const closed = await adaptiveRepo.closeAttempt(tx, attemptId, {
    outcome,
    declaredDurationSec: durationSec,
    endedAt: ended,
    updatedAt: ended,
  });
  if (!closed) {
    return { ok: false, code: 'already_closed' };
  }

  const mayUpdateRecord =
    durationSec > 0 &&
    mode !== 'unknown' &&
    (attempt.format === 'record'
      ? mode === 'completed' || mode === 'relapsed'
      : success && attempt.format === 'interval');
  if (mayUpdateRecord) {
    await adaptiveRepo.upsertRecordIfBetter(tx, {
      habitCategory: PORN_HABIT_CATEGORY,
      format: attempt.format === 'record' ? 'record' : 'interval',
      bestDurationSec: durationSec,
      attemptId,
      achievedAt: ended,
    });
  }

  const updated = (await adaptiveRepo.getAttemptById(tx, attemptId))!;
  const tierMessage = await applyPornTierAfterClose(tx, updated);
  const grantAt = new Date(ended);
  let goldAmount = 0;
  if (attempt.format === 'record' && mode !== 'unknown') {
    goldAmount = await maybeGrantPornRecordMilestoneGold(tx, durationSec, grantAt);
  } else if (attempt.format !== 'record') {
    goldAmount = await maybeGrantPornTierGold(tx, updated, success, grantAt);
  }
  return { ok: true, attempt: updated, tierMessage, goldGranted: goldAmount > 0, goldAmount };
}

export async function closePornAdaptiveChallenge(
  db: Db,
  attemptId: string,
  mode: 'completed' | 'relapsed' | 'unknown',
): Promise<CloseAdaptiveResult> {
  let result: CloseAdaptiveResult = { ok: false, code: 'not_found' };
  await db.withExclusiveTransactionAsync(async (tx) => {
    result = await closePornAdaptiveChallengeOnConn(tx, attemptId, mode);
  });
  return result;
}

export type PornAdaptiveDashboard = Omit<VapeAdaptiveDashboard, 'vapeActive'> & { pornActive: boolean };

export async function getPornAdaptiveDashboard(db: Db): Promise<PornAdaptiveDashboard> {
  const pornActive = await pornGoalActive(db);
  const state = await adaptiveRepo.getOrInitState(db, PORN_HABIT_CATEGORY);
  const running = await adaptiveRepo.getRunningAttempt(db, PORN_HABIT_CATEGORY);
  const record = await adaptiveRepo.getRecord(db, PORN_HABIT_CATEGORY, 'record');
  const history = await adaptiveRepo.listRecentAttempts(db, PORN_HABIT_CATEGORY, 10);
  const recommended: VapeChallengeFormat[] = pornActive ? ['delay_craving', 'breathing'] : [];
  const nextInterval = state.tierIndexInterval + 1;
  return {
    pornActive,
    state,
    running,
    recommended,
    nextTierMinutes: nextTierObjectiveMinutes(state.tierIndex),
    nextIntervalTierMinutes: nextInterval < VAPE_TIER_COUNT ? intervalMinutesForTier(nextInterval) : null,
    record,
    history,
  };
}

export async function setManualPornTier(db: Db, track: VapeTierTrack, tierIndex: number): Promise<AdaptiveChallengeState> {
  const clamped = Math.max(0, Math.min(tierIndex, VAPE_TIER_COUNT - 1));
  const now = nowIso();
  await db.withExclusiveTransactionAsync(async (tx) => {
    await adaptiveRepo.getOrInitState(tx, PORN_HABIT_CATEGORY);
    if (track === 'delay') {
      await adaptiveRepo.updateStateTier(tx, PORN_HABIT_CATEGORY, clamped, true, now);
    } else {
      await adaptiveRepo.updateStateIntervalTier(tx, PORN_HABIT_CATEGORY, clamped, true, now);
    }
  });
  return adaptiveRepo.getOrInitState(db, PORN_HABIT_CATEGORY);
}

export async function resumeAutoPornTier(db: Db, track: VapeTierTrack): Promise<AdaptiveChallengeState> {
  const now = nowIso();
  await db.withExclusiveTransactionAsync(async (tx) => {
    await adaptiveRepo.getOrInitState(tx, PORN_HABIT_CATEGORY);
    await adaptiveRepo.resumeAutoTier(tx, PORN_HABIT_CATEGORY, track, now);
  });
  return adaptiveRepo.getOrInitState(db, PORN_HABIT_CATEGORY);
}