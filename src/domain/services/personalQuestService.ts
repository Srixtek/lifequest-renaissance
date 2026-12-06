import type { Db } from '../../data/db/client';
import * as personalQuestRepo from '../../data/db/repositories/personalQuestRepo';
import * as renewableQuestRepo from '../../data/db/repositories/renewableQuestRepo';
import type { RenewableQuestRow } from '../../data/db/repositories/renewableQuestRepo';
import { MAX_ACTIVE_RENEWABLE } from '../../data/content/renewableQuestTemplates';
import { personalQuestConfiguredGold } from '../economy/personalQuestReward';
import { createId } from '../../utils/id';
import { resolveCtx, type DailyOpts } from './dailyQuestService';
import { evaluatePersonalQuestProof, parsePersonalQuestMeta, type PersonalQuestProgressMeta } from './personalQuestEvidence';
import { PERSONAL_QUEST_TEMPLATE_ID } from './personalQuestTemplates';
import { templateForPersonalRow } from './personalQuestTemplates';
import type { PersonalQuestDifficulty } from '../economy/personalQuestReward';
import type {
  PersonalQuestKind,
  PersonalValidationKind,
} from '../../data/db/repositories/personalQuestRepo';
import type { RenewableProofKind } from '../../data/content/renewableQuestTemplates';

export type CreatePersonalQuestInput = {
  kind: PersonalQuestKind;
  title: string;
  description?: string;
  validationKind: PersonalValidationKind;
  difficulty: PersonalQuestDifficulty;
  habitProof?: RenewableProofKind;
  habitParams?: Record<string, unknown>;
  timerTargetSec?: number;
  recurrenceKind?: 'daily' | 'weekly' | 'monthly';
};

function difficultyLabel(d: PersonalQuestDifficulty): 'facile' | 'normal' | 'engagé' {
  if (d === 'facile') return 'facile';
  if (d === 'difficile') return 'engagé';
  return 'normal';
}

function buildMeta(def: personalQuestRepo.PersonalQuestDefinitionRow, occurrenceKey: string): PersonalQuestProgressMeta {
  let objective = 'Valide ta progression.';
  let nextStep = 'Suis les instructions de la carte.';
  const durationLabel = def.timerTargetSec ? `~${Math.ceil(def.timerTargetSec / 60)} min` : '—';
  if (def.validationKind === 'manual_confirm') {
    objective = 'Confirme honnêtement quand c\'est fait.';
    nextStep = 'Bouton « J\'ai fait » sur la carte.';
  } else if (def.validationKind === 'persistent_timer') {
    objective = `Tiens le chrono ${durationLabel}.`;
    nextStep = 'Lance le chrono depuis la carte.';
  } else if (def.validationKind === 'habit_evidence') {
    objective = 'Réalise l\'action dans le tracker lié (sans double récompense base).';
    nextStep = 'Ouvre le tracker puis réclame la quête.';
  }
  let dailyParams: PersonalQuestProgressMeta['dailyParams'] = {};
  if (def.habitParamsJson) {
    try {
      dailyParams = JSON.parse(def.habitParamsJson) as PersonalQuestProgressMeta['dailyParams'];
    } catch {
      dailyParams = {};
    }
  }
  return {
    personalDefId: def.id,
    personalKind: def.kind,
    occurrenceKey,
    validationKind: def.validationKind,
    title: def.title,
    description: def.description,
    objective,
    nextStep,
    difficultyLabel: difficultyLabel(def.difficulty),
    durationLabel,
    habitProof: (def.habitProof as RenewableProofKind | null) ?? undefined,
    dailyParams,
    timerTargetSec: def.timerTargetSec ?? undefined,
    activityId: dailyParams?.activityId as 'pushups' | 'walking' | undefined,
  };
}

async function occurrenceKeyFor(def: personalQuestRepo.PersonalQuestDefinitionRow, today: string): Promise<string> {
  if (def.kind === 'once') return 'once';
  if (def.kind === 'permanent') return `perm:${today}:${Date.now()}`;
  const kind = def.recurrenceKind ?? 'daily';
  if (kind === 'weekly') return `w:${today.slice(0, 7)}`;
  if (kind === 'monthly') return `m:${today.slice(0, 7)}`;
  return `d:${today}`;
}

export async function createPersonalQuest(
  db: Db,
  input: CreatePersonalQuestInput,
  opts: DailyOpts = {},
): Promise<{ ok: true; id: string } | { ok: false; message: string }> {
  const title = input.title.trim();
  if (!title) return { ok: false, message: 'Titre requis.' };
  const id = createId('pqd');
  const now = (opts.now ?? new Date()).toISOString();
  await personalQuestRepo.insertDefinition(db, {
    id,
    kind: input.kind,
    title,
    description: (input.description ?? '').trim(),
    validationKind: input.validationKind,
    habitProof: input.habitProof ?? null,
    habitParamsJson: input.habitParams ? JSON.stringify(input.habitParams) : null,
    timerTargetSec: input.timerTargetSec ?? null,
    difficulty: input.difficulty,
    recurrenceKind: input.recurrenceKind ?? (input.kind === 'recurring' ? 'daily' : null),
    recurrenceJson: null,
    status: 'active',
    activeInstanceId: null,
    createdAt: now,
    updatedAt: now,
    archivedAt: null,
  });
  return { ok: true, id };
}

export async function activatePersonalQuest(
  db: Db,
  definitionId: string,
  opts: DailyOpts = {},
): Promise<{ ok: true; instanceId: string } | { ok: false; message: string }> {
  let out: { ok: true; instanceId: string } | { ok: false; message: string } = {
    ok: false,
    message: 'Quête introuvable.',
  };
  await db.withExclusiveTransactionAsync(async (tx) => {
    const def = await personalQuestRepo.getDefinition(tx, definitionId);
    if (!def || def.status === 'archived') return;
    if (def.status === 'paused') {
      out = { ok: false, message: 'Quête en pause — reprends-la d\'abord.' };
      return;
    }
    if ((await renewableQuestRepo.countActive(tx)) >= MAX_ACTIVE_RENEWABLE) {
      out = {
        ok: false,
        message: `Carnet plein (${MAX_ACTIVE_RENEWABLE}). Termine ou abandonne une quête avant d'en activer une autre.`,
      };
      return;
    }
    if (def.kind === 'once' && def.activeInstanceId) {
      const inst = await renewableQuestRepo.getInstance(tx, def.activeInstanceId);
      if (inst && (inst.status === 'active' || inst.status === 'ready')) {
        out = { ok: false, message: 'Quête ponctuelle déjà en cours.' };
        return;
      }
    }
    const ctx = await resolveCtx(tx, opts);
    const occ = await occurrenceKeyFor(def, ctx.today);
    if (def.kind === 'recurring' && (await personalQuestRepo.hasHistoryOccurrence(tx, def.id, occ))) {
      out = { ok: false, message: 'Occurrence déjà réclamée pour cette période.' };
      return;
    }
    const instanceId = createId('rnw');
    const at = ctx.now.toISOString();
    const reward = personalQuestConfiguredGold(def.difficulty);
    const meta = buildMeta(def, occ);
    await renewableQuestRepo.insertOffered(tx, instanceId, PERSONAL_QUEST_TEMPLATE_ID, 'habitudes', reward, at);
    await renewableQuestRepo.markActive(tx, instanceId, at, JSON.stringify(meta), null);
    def.activeInstanceId = instanceId;
    def.updatedAt = at;
    await personalQuestRepo.updateDefinition(tx, def);
    out = { ok: true, instanceId };
  });
  return out;
}

export async function confirmPersonalQuestManual(
  db: Db,
  instanceId: string,
  opts: DailyOpts = {},
): Promise<{ ok: boolean; message: string }> {
  const row = await renewableQuestRepo.getInstance(db, instanceId);
  if (!row || row.templateId !== PERSONAL_QUEST_TEMPLATE_ID) {
    return { ok: false, message: 'Carte personnelle introuvable.' };
  }
  const meta = parsePersonalQuestMeta(row.progressJson);
  if (!meta || meta.validationKind !== 'manual_confirm') {
    return { ok: false, message: 'Cette quête ne se valide pas manuellement.' };
  }
  meta.manualConfirmed = true;
  const at = (opts.now ?? new Date()).toISOString();
  await renewableQuestRepo.updateProgress(db, instanceId, JSON.stringify(meta), row.challengeSessionId, at);
  if (row.acceptedAt) {
    const template = templateForPersonalRow(row);
    if (template) {
      const progress = await evaluatePersonalQuestProof(db, template, row.acceptedAt, JSON.stringify(meta), row.challengeSessionId);
      if (progress.current >= progress.target) {
        await renewableQuestRepo.markReady(db, instanceId, JSON.stringify(meta), at);
      }
    }
  }
  return { ok: true, message: 'Confirmé — tu peux réclamer si la carte est prête.' };
}

export async function archivePersonalQuest(db: Db, definitionId: string, opts: DailyOpts = {}): Promise<{ ok: boolean }> {
  const def = await personalQuestRepo.getDefinition(db, definitionId);
  if (!def) return { ok: false };
  const at = (opts.now ?? new Date()).toISOString();
  def.status = 'archived';
  def.archivedAt = at;
  def.updatedAt = at;
  def.activeInstanceId = null;
  await personalQuestRepo.updateDefinition(db, def);
  return { ok: true };
}

export async function listPersonalQuestDashboard(db: Db) {
  const defs = await personalQuestRepo.listDefinitions(db);
  const instances = await renewableQuestRepo.listInstances(db);
  const byId = new Map(instances.map((i) => [i.id, i]));
  return defs.map((d) => ({
    definition: d,
    activeInstance: d.activeInstanceId ? (byId.get(d.activeInstanceId) ?? null) : null,
  }));
}

export async function onPersonalQuestClaimed(
  db: Db,
  row: RenewableQuestRow,
  rewardGold: number,
  at: string,
): Promise<void> {
  const meta = parsePersonalQuestMeta(row.progressJson);
  if (!meta) return;
  const def = await personalQuestRepo.getDefinition(db, meta.personalDefId);
  if (!def) return;
  await personalQuestRepo.insertHistory(db, {
    id: createId('pqh'),
    definitionId: def.id,
    occurrenceKey: meta.occurrenceKey,
    renewableInstanceId: row.id,
    completedAt: at,
    rewardGold,
    createdAt: at,
  });
  def.activeInstanceId = def.kind === 'permanent' || def.kind === 'recurring' ? null : def.activeInstanceId;
  if (def.kind === 'once') def.status = 'archived';
  def.updatedAt = at;
  if (def.kind === 'once') def.archivedAt = at;
  await personalQuestRepo.updateDefinition(db, def);
}