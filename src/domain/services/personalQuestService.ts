import type { Db } from '../../data/db/client';
import type { SqlRunner } from '../../data/db/sqlRunner';
import * as personalQuestRepo from '../../data/db/repositories/personalQuestRepo';
import * as renewableQuestRepo from '../../data/db/repositories/renewableQuestRepo';
import type { RenewableQuestRow } from '../../data/db/repositories/renewableQuestRepo';
import { MAX_ACTIVE_RENEWABLE } from '../../data/content/renewableQuestTemplates';
import { personalQuestConfiguredGold } from '../economy/personalQuestReward';
import { createId } from '../../utils/id';
import { resolveCtx, type DailyOpts } from './dailyQuestService';
import { occurrenceKeyFor } from './personalQuestOccurrence';
import * as challengeSessionRepo from '../../data/db/repositories/challengeSessionRepo';
import { closeChallengeSessionOnConn } from './challengeService';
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

async function closePersonalActiveInstance(tx: SqlRunner, instanceId: string, at: string): Promise<void> {
  const row = await renewableQuestRepo.getInstance(tx, instanceId);
  if (!row || row.templateId !== PERSONAL_QUEST_TEMPLATE_ID) return;
  if (row.status !== 'active' && row.status !== 'ready') return;
  if (row.challengeSessionId) {
    const session = await challengeSessionRepo.getById(tx, row.challengeSessionId);
    if (session?.state === 'running') {
      await closeChallengeSessionOnConn(tx, row.challengeSessionId, 'interrupted', { requireSportConfirm: false });
    }
  }
  await renewableQuestRepo.markFailed(tx, instanceId, at);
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
    if (def.activeInstanceId) {
      const inst = await renewableQuestRepo.getInstance(tx, def.activeInstanceId);
      if (inst && (inst.status === 'active' || inst.status === 'ready')) {
        out = {
          ok: false,
          message: def.kind === 'once' ? 'Quête ponctuelle déjà en cours.' : 'Une carte est déjà active pour cette quête.',
        };
        return;
      }
    }
    const ctx = await resolveCtx(tx, opts);
    const occ = await occurrenceKeyFor(tx, def, ctx);
    if (occ.endsWith(':skip')) {
      out = { ok: false, message: 'Ce n\'est pas le jour prévu pour cette occurrence.' };
      return;
    }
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
  if (row.status === 'claimed' || row.status === 'failed') {
    return { ok: false, message: 'Carte déjà terminée.' };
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

export async function archivePersonalQuest(
  db: Db,
  definitionId: string,
  opts: DailyOpts = {},
): Promise<{ ok: boolean; message: string }> {
  let ok = false;
  let message = 'Quête introuvable.';
  const at = (opts.now ?? new Date()).toISOString();
  await db.withExclusiveTransactionAsync(async (tx) => {
    const def = await personalQuestRepo.getDefinition(tx, definitionId);
    if (!def || def.status === 'archived') return;
    if (def.activeInstanceId) {
      const inst = await renewableQuestRepo.getInstance(tx, def.activeInstanceId);
      if (inst && (inst.status === 'active' || inst.status === 'ready')) {
        await closePersonalActiveInstance(tx, def.activeInstanceId, at);
      }
    }
    def.status = 'archived';
    def.archivedAt = at;
    def.updatedAt = at;
    def.activeInstanceId = null;
    await personalQuestRepo.updateDefinition(tx, def);
    ok = true;
    message = 'Quête archivée.';
  });
  return { ok, message };
}

export async function pausePersonalQuest(db: Db, definitionId: string, opts: DailyOpts = {}): Promise<{ ok: boolean; message: string }> {
  const at = (opts.now ?? new Date()).toISOString();
  let out = { ok: false, message: 'Quête introuvable.' };
  await db.withExclusiveTransactionAsync(async (tx) => {
    const def = await personalQuestRepo.getDefinition(tx, definitionId);
    if (!def || def.status === 'archived') return;
    if (def.activeInstanceId) {
      const inst = await renewableQuestRepo.getInstance(tx, def.activeInstanceId);
      if (inst && (inst.status === 'active' || inst.status === 'ready')) {
        await closePersonalActiveInstance(tx, def.activeInstanceId, at);
        def.activeInstanceId = null;
      }
    }
    def.status = 'paused';
    def.updatedAt = at;
    await personalQuestRepo.updateDefinition(tx, def);
    out = { ok: true, message: 'Quête en pause.' };
  });
  return out;
}

export async function resumePersonalQuest(db: Db, definitionId: string, opts: DailyOpts = {}): Promise<{ ok: boolean; message: string }> {
  const def = await personalQuestRepo.getDefinition(db, definitionId);
  if (!def) return { ok: false, message: 'Quête introuvable.' };
  if (def.status !== 'paused') return { ok: false, message: 'La quête n\'est pas en pause.' };
  def.status = 'active';
  def.updatedAt = (opts.now ?? new Date()).toISOString();
  await personalQuestRepo.updateDefinition(db, def);
  return { ok: true, message: 'Quête reprise — active-la quand tu veux.' };
}

export type PersonalQuestDefinitionPatch = {
  title?: string;
  description?: string;
  difficulty?: PersonalQuestDifficulty;
  recurrenceKind?: 'daily' | 'weekly' | 'monthly';
  recurrenceJson?: Record<string, unknown> | null;
  validationKind?: personalQuestRepo.PersonalValidationKind;
  timerTargetSec?: number | null;
  habitProof?: RenewableProofKind | null;
};

export async function updatePersonalQuestDefinition(
  db: Db,
  definitionId: string,
  patch: PersonalQuestDefinitionPatch,
  opts: DailyOpts = {},
): Promise<{ ok: boolean; message: string }> {
  const def = await personalQuestRepo.getDefinition(db, definitionId);
  if (!def) return { ok: false, message: 'Quête introuvable.' };
  if (def.status === 'archived') return { ok: false, message: 'Quête archivée — modification impossible.' };
  if (def.activeInstanceId) {
    const inst = await renewableQuestRepo.getInstance(db, def.activeInstanceId);
    if (inst && (inst.status === 'active' || inst.status === 'ready')) {
      return { ok: false, message: 'Termine ou annule la carte active avant de modifier.' };
    }
  }
  const historyRows = await personalQuestRepo.countHistoryRows(db, def.id);
  if (historyRows > 0 && (patch.validationKind != null || patch.difficulty != null)) {
    return { ok: false, message: 'Difficulté et validation ne changent pas après une réussite enregistrée.' };
  }
  if (patch.title != null) {
    const t = patch.title.trim();
    if (!t) return { ok: false, message: 'Titre requis.' };
    def.title = t;
  }
  if (patch.description != null) def.description = patch.description.trim();
  if (patch.difficulty != null) def.difficulty = patch.difficulty;
  if (patch.recurrenceKind != null && def.kind === 'recurring') def.recurrenceKind = patch.recurrenceKind;
  if (patch.recurrenceJson !== undefined) {
    def.recurrenceJson = patch.recurrenceJson ? JSON.stringify(patch.recurrenceJson) : null;
  }
  if (patch.validationKind != null) def.validationKind = patch.validationKind;
  if (patch.timerTargetSec !== undefined) def.timerTargetSec = patch.timerTargetSec;
  if (patch.habitProof !== undefined) def.habitProof = patch.habitProof;
  def.updatedAt = (opts.now ?? new Date()).toISOString();
  await personalQuestRepo.updateDefinition(db, def);
  return { ok: true, message: 'Enregistré.' };
}

type TimerMeta = { state: 'running' | 'stopped'; startedUtc: string; targetSec: number; partialBestSec?: number };

export async function startPersonalQuestTimer(
  db: Db,
  instanceId: string,
  opts: DailyOpts = {},
): Promise<{ ok: boolean; message: string }> {
  const row = await renewableQuestRepo.getInstance(db, instanceId);
  if (!row || row.templateId !== PERSONAL_QUEST_TEMPLATE_ID || row.status !== 'active') {
    return { ok: false, message: 'Chrono indisponible.' };
  }
  const meta = parsePersonalQuestMeta(row.progressJson);
  if (!meta || meta.validationKind !== 'persistent_timer') return { ok: false, message: 'Pas un chrono.' };
  const timer = (meta as PersonalQuestProgressMeta & { timer?: TimerMeta }).timer;
  if (timer?.state === 'running') return { ok: false, message: 'Chrono déjà en cours.' };
  const targetSec = meta.timerTargetSec ?? 600;
  const startedUtc = (opts.now ?? new Date()).toISOString();
  (meta as PersonalQuestProgressMeta & { timer: TimerMeta }).timer = {
    state: 'running',
    startedUtc,
    targetSec,
    partialBestSec: timer?.partialBestSec,
  };
  const at = startedUtc;
  await renewableQuestRepo.updateProgress(db, instanceId, JSON.stringify(meta), row.challengeSessionId, at);
  return { ok: true, message: 'Chrono lancé.' };
}

export async function finishPersonalQuestTimer(
  db: Db,
  instanceId: string,
  opts: DailyOpts = {},
): Promise<{ ok: boolean; message: string }> {
  const row = await renewableQuestRepo.getInstance(db, instanceId);
  if (!row || row.templateId !== PERSONAL_QUEST_TEMPLATE_ID) return { ok: false, message: 'Carte introuvable.' };
  const meta = parsePersonalQuestMeta(row.progressJson);
  if (!meta || meta.validationKind !== 'persistent_timer') return { ok: false, message: 'Pas un chrono.' };
  const timer = (meta as PersonalQuestProgressMeta & { timer?: TimerMeta }).timer;
  if (!timer || timer.state !== 'running') return { ok: false, message: 'Aucun chrono actif.' };
  const now = opts.now ?? new Date();
  const elapsed = Math.max(0, Math.floor((now.getTime() - Date.parse(timer.startedUtc)) / 1000));
  timer.state = 'stopped';
  timer.partialBestSec = Math.max(timer.partialBestSec ?? 0, elapsed);
  (meta as PersonalQuestProgressMeta & { timer: TimerMeta }).timer = timer;
  const at = now.toISOString();
  await renewableQuestRepo.updateProgress(db, instanceId, JSON.stringify(meta), row.challengeSessionId, at);
  if (row.acceptedAt && elapsed >= timer.targetSec) {
    await renewableQuestRepo.markReady(db, instanceId, JSON.stringify(meta), at);
    return { ok: true, message: 'Objectif atteint — tu peux réclamer.' };
  }
  return { ok: true, message: `${elapsed} s enregistrés — objectif ${timer.targetSec} s.` };
}

export type PersonalQuestListFilter = 'today' | 'active' | 'done' | 'all' | 'archived';

export async function listPersonalQuestDashboard(db: Db, filter: PersonalQuestListFilter = 'all') {
  const defs =
    filter === 'archived'
      ? (await personalQuestRepo.listAllDefinitionsIncludingArchived(db)).filter((d) => d.status === 'archived')
      : filter === 'all'
        ? await personalQuestRepo.listAllDefinitionsIncludingArchived(db)
        : await personalQuestRepo.listDefinitions(db);
  const instances = await renewableQuestRepo.listInstances(db);
  const byId = new Map(instances.map((i) => [i.id, i]));
  const history = await personalQuestRepo.listHistory(db);
  const historyByDef = new Map<string, number>();
  for (const h of history) historyByDef.set(h.definitionId, (historyByDef.get(h.definitionId) ?? 0) + 1);

  return defs
    .map((d) => ({
      definition: d,
      activeInstance: d.activeInstanceId ? (byId.get(d.activeInstanceId) ?? null) : null,
      completedCount: historyByDef.get(d.id) ?? 0,
    }))
    .filter(({ definition: d, activeInstance: inst }) => {
      if (filter === 'archived') return d.status === 'archived';
      if (filter === 'active') return d.status !== 'archived' && !!inst;
      if (filter === 'done') return (historyByDef.get(d.id) ?? 0) > 0 && !inst;
      if (filter === 'today') return d.status !== 'archived' && (!!inst || d.status === 'active');
      return true;
    });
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