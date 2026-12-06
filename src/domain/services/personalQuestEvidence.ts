import type { Db } from '../../data/db/client';
import type { SqlRunner } from '../../data/db/sqlRunner';
import type { RenewableQuestTemplate } from '../../data/content/renewableQuestTemplates';
import { findDailyEvidence, type DailyParams } from './dailyQuestEvidence';
import { displayElapsedSec } from './challengeService';
import * as challengeSessionRepo from '../../data/db/repositories/challengeSessionRepo';
import type { QuestProgress } from './questEvidence';
import type { PersonalValidationKind } from '../../data/db/repositories/personalQuestRepo';
import type { RenewableProofKind } from '../../data/content/renewableQuestTemplates';
type TimerState = { state: 'running' | 'stopped'; startedUtc: string; targetSec: number; partialBestSec?: number };

type Conn = Db | SqlRunner;

export type PersonalQuestProgressMeta = {
  personalDefId: string;
  personalKind: 'once' | 'recurring' | 'permanent';
  occurrenceKey: string;
  validationKind: PersonalValidationKind;
  title: string;
  description?: string;
  objective: string;
  nextStep: string;
  difficultyLabel: 'facile' | 'normal' | 'engagé';
  durationLabel: string;
  habitProof?: RenewableProofKind;
  dailyParams?: DailyParams;
  timerTargetSec?: number;
  manualConfirmed?: boolean;
  activityId?: 'pushups' | 'walking';
};

function readProgress(progressJson: string | null): Record<string, unknown> {
  if (!progressJson) return {};
  try {
    const v = JSON.parse(progressJson) as Record<string, unknown>;
    return v && typeof v === 'object' ? v : {};
  } catch {
    return {};
  }
}

export function parsePersonalQuestMeta(progressJson: string | null): PersonalQuestProgressMeta | null {
  const raw = readProgress(progressJson);
  if (!raw.personalDefId || !raw.validationKind) return null;
  return raw as unknown as PersonalQuestProgressMeta;
}

export async function evaluatePersonalQuestProof(
  db: Conn,
  template: RenewableQuestTemplate,
  acceptedAt: string,
  progressJson: string | null,
  challengeSessionId: string | null,
): Promise<QuestProgress> {
  const meta = parsePersonalQuestMeta(progressJson);
  if (!meta) return { current: 0, target: 1, label: '0 / 1' };

  switch (meta.validationKind) {
    case 'manual_confirm':
      return meta.manualConfirmed
        ? { current: 1, target: 1, label: '1 / 1 confirmation' }
        : { current: 0, target: 1, label: '0 / 1 confirmation' };
    case 'persistent_timer': {
      const target = meta.timerTargetSec ?? template.targetDurationSec ?? 600;
      const timer = readProgress(progressJson).timer as TimerState | undefined;
      if (timer?.state === 'running') {
        const elapsed = displayElapsedSec({
          id: '',
          type: 'sport',
          startedUtc: timer.startedUtc,
          endedUtc: null,
          targetDurationSec: target,
          state: 'running',
          durationSec: 0,
          userConfirmed: false,
          userConfirmedDurationSec: null,
          createdAt: timer.startedUtc,
          updatedAt: timer.startedUtc,
        });
        return { current: Math.min(target, elapsed), target, label: `${Math.min(target, elapsed)} / ${target} s` };
      }
      if (timer?.state === 'stopped' && (timer.partialBestSec ?? 0) >= target) {
        return { current: 1, target: 1, label: `1 / 1 (${target}s)` };
      }
      if (challengeSessionId) {
        const cs = await challengeSessionRepo.getById(db, challengeSessionId);
        if (cs?.state === 'completed' && (cs.durationSec ?? 0) >= target && cs.startedUtc >= acceptedAt) {
          return { current: 1, target: 1, label: `1 / 1 (${target}s)` };
        }
      }
      return { current: 0, target: 1, label: `0 / 1 (${target}s)` };
    }
    case 'habit_evidence': {
      if (!meta.habitProof) return { current: 0, target: 1, label: '0 / 1 preuve' };
      const pseudo: RenewableQuestTemplate = {
        ...template,
        proof: meta.habitProof,
        activityId: meta.activityId,
      };
      const ev = await findDailyEvidence(db, pseudo, acceptedAt, meta.dailyParams);
      return ev
        ? { current: 1, target: 1, label: '1 / 1 preuve' }
        : { current: 0, target: 1, label: '0 / 1 preuve' };
    }
    default:
      return { current: 0, target: 1, label: '0 / 1' };
  }
}