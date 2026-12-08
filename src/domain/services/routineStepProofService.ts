import type { Db } from '../../data/db/client';
import type { LifestyleRoutineStepRow } from '../../data/db/repositories/lifestyleRoutinesRepo';
import * as goalRepo from '../../data/db/repositories/goalRepo';
import * as challengeSessionRepo from '../../data/db/repositories/challengeSessionRepo';
import { getVapeTrackerDashboard } from './vapeTrackerService';
import { getPornTrackerDashboard } from './pornTrackerService';
import { getAlcoholAbstinenceDashboard } from './alcoholAbstinenceService';
import type { ChallengeType } from '../models/challengeSession';

export type RoutineStepProofResult =
  | { ok: true }
  | { ok: false; message: string };

function payload(step: LifestyleRoutineStepRow): Record<string, unknown> {
  try {
    return JSON.parse(step.payloadJson) as Record<string, unknown>;
  } catch {
    return {};
  }
}

export async function verifyRoutineStepProof(
  db: Db,
  step: LifestyleRoutineStepRow,
  localDate: string,
): Promise<RoutineStepProofResult> {
  if (step.stepType === 'confirm') return { ok: true };

  const p = payload(step);

  if (step.stepType === 'habit_link') {
    const goalId = typeof p.goalId === 'string' ? p.goalId : null;
    if (!goalId) return { ok: false, message: 'Étape habituelle : objectif non configuré.' };
    const tr = await goalRepo.getTracking(db, goalId, localDate);
    if (!tr || tr.status === 'unknown' || tr.status === 'miss') {
      return { ok: false, message: 'Valide d’abord l’habitude liée pour aujourd’hui.' };
    }
    return { ok: true };
  }

  if (step.stepType === 'quantity') {
    const goalId = typeof p.goalId === 'string' ? p.goalId : null;
    const min = typeof p.minValue === 'number' ? p.minValue : null;
    if (!goalId || min == null) return { ok: false, message: 'Étape quantité : cible non configurée.' };
    const tr = await goalRepo.getTracking(db, goalId, localDate);
    if (tr?.value == null || tr.value < min) {
      return { ok: false, message: `Enregistre au moins ${min} pour valider cette étape.` };
    }
    return { ok: true };
  }

  if (step.stepType === 'chrono') {
    const chronoKind = typeof p.chronoKind === 'string' ? p.chronoKind : 'vape';
    if (chronoKind === 'vape') {
      const dash = await getVapeTrackerDashboard(db);
      if (!dash.active && dash.claims.length === 0) {
        return { ok: false, message: 'Démarre ou termine un chrono vape pour valider.' };
      }
      return { ok: true };
    }
    if (chronoKind === 'porn') {
      const dash = await getPornTrackerDashboard(db);
      if (!dash.active && dash.claims.length === 0) {
        return { ok: false, message: 'Démarre ou termine le chrono sans pornographie.' };
      }
      return { ok: true };
    }
    if (chronoKind === 'alcohol') {
      const dash = await getAlcoholAbstinenceDashboard(db);
      if (!dash.active && dash.claims.length === 0) {
        return { ok: false, message: 'Démarre ou termine un chrono abstinence alcool.' };
      }
      return { ok: true };
    }
    const challengeType = (typeof p.challengeType === 'string' ? p.challengeType : 'no_screen') as ChallengeType;
    const running = await challengeSessionRepo.getRunningByType(db, challengeType);
    if (!running) {
      return { ok: false, message: 'Lance le chrono demandé avant de cocher.' };
    }
    return { ok: true };
  }

  if (step.stepType === 'personal_goal') {
    const instanceId = typeof p.personalQuestInstanceId === 'string' ? p.personalQuestInstanceId : null;
    if (!instanceId) return { ok: false, message: 'Objectif personnel : mission non liée.' };
    const row = await db.getFirstAsync<{ status: string }>(
      `SELECT status FROM personal_quest_instances WHERE id = ?`,
      instanceId,
    );
    if (!row || row.status !== 'completed') {
      return { ok: false, message: 'Termine la mission personnelle liée avant de cocher.' };
    }
    return { ok: true };
  }

  return { ok: true };
}