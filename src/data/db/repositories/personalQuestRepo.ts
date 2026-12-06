import type { SqlRunner } from '../sqlRunner';
import type { PersonalQuestDifficulty } from '../../../domain/economy/personalQuestReward';

type Conn = SqlRunner;

export type PersonalQuestKind = 'once' | 'recurring' | 'permanent';
export type PersonalValidationKind = 'manual_confirm' | 'persistent_timer' | 'habit_evidence';
export type PersonalQuestStatus = 'active' | 'paused' | 'archived';

export interface PersonalQuestDefinitionRow {
  id: string;
  kind: PersonalQuestKind;
  title: string;
  description: string;
  validationKind: PersonalValidationKind;
  habitProof: string | null;
  habitParamsJson: string | null;
  timerTargetSec: number | null;
  difficulty: PersonalQuestDifficulty;
  recurrenceKind: string | null;
  recurrenceJson: string | null;
  status: PersonalQuestStatus;
  activeInstanceId: string | null;
  createdAt: string;
  updatedAt: string;
  archivedAt: string | null;
}

function mapDef(r: Record<string, unknown>): PersonalQuestDefinitionRow {
  return {
    id: String(r.id),
    kind: String(r.kind) as PersonalQuestKind,
    title: String(r.title),
    description: String(r.description ?? ''),
    validationKind: String(r.validation_kind) as PersonalValidationKind,
    habitProof: r.habit_proof != null ? String(r.habit_proof) : null,
    habitParamsJson: r.habit_params_json != null ? String(r.habit_params_json) : null,
    timerTargetSec: r.timer_target_sec != null ? Number(r.timer_target_sec) : null,
    difficulty: String(r.difficulty) as PersonalQuestDifficulty,
    recurrenceKind: r.recurrence_kind != null ? String(r.recurrence_kind) : null,
    recurrenceJson: r.recurrence_json != null ? String(r.recurrence_json) : null,
    status: String(r.status) as PersonalQuestStatus,
    activeInstanceId: r.active_instance_id != null ? String(r.active_instance_id) : null,
    createdAt: String(r.created_at),
    updatedAt: String(r.updated_at),
    archivedAt: r.archived_at != null ? String(r.archived_at) : null,
  };
}

export async function insertDefinition(db: Conn, row: PersonalQuestDefinitionRow): Promise<void> {
  await db.runAsync(
    `INSERT INTO personal_quest_definitions
      (id, kind, title, description, validation_kind, habit_proof, habit_params_json, timer_target_sec,
       difficulty, recurrence_kind, recurrence_json, status, active_instance_id, created_at, updated_at, archived_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    row.id,
    row.kind,
    row.title,
    row.description,
    row.validationKind,
    row.habitProof,
    row.habitParamsJson,
    row.timerTargetSec,
    row.difficulty,
    row.recurrenceKind,
    row.recurrenceJson,
    row.status,
    row.activeInstanceId,
    row.createdAt,
    row.updatedAt,
    row.archivedAt,
  );
}

export async function updateDefinition(db: Conn, row: PersonalQuestDefinitionRow): Promise<void> {
  await db.runAsync(
    `UPDATE personal_quest_definitions SET
      title = ?, description = ?, validation_kind = ?, habit_proof = ?, habit_params_json = ?,
      timer_target_sec = ?, difficulty = ?, recurrence_kind = ?, recurrence_json = ?,
      status = ?, active_instance_id = ?, updated_at = ?, archived_at = ?
     WHERE id = ?`,
    row.title,
    row.description,
    row.validationKind,
    row.habitProof,
    row.habitParamsJson,
    row.timerTargetSec,
    row.difficulty,
    row.recurrenceKind,
    row.recurrenceJson,
    row.status,
    row.activeInstanceId,
    row.updatedAt,
    row.archivedAt,
    row.id,
  );
}

export async function getDefinition(db: Conn, id: string): Promise<PersonalQuestDefinitionRow | null> {
  const r = await db.getFirstAsync<Record<string, unknown>>(
    `SELECT * FROM personal_quest_definitions WHERE id = ?`,
    id,
  );
  return r ? mapDef(r) : null;
}

export async function listDefinitions(db: Conn, status?: PersonalQuestStatus): Promise<PersonalQuestDefinitionRow[]> {
  const rows = status
    ? await db.getAllAsync<Record<string, unknown>>(
        `SELECT * FROM personal_quest_definitions WHERE status = ? ORDER BY created_at DESC`,
        status,
      )
    : await db.getAllAsync<Record<string, unknown>>(
        `SELECT * FROM personal_quest_definitions WHERE status != 'archived' ORDER BY created_at DESC`,
      );
  return rows.map(mapDef);
}

export async function insertHistory(
  db: Conn,
  row: {
    id: string;
    definitionId: string;
    occurrenceKey: string;
    renewableInstanceId: string | null;
    completedAt: string;
    rewardGold: number;
    createdAt: string;
  },
): Promise<void> {
  await db.runAsync(
    `INSERT INTO personal_quest_history
     (id, definition_id, occurrence_key, renewable_instance_id, completed_at, reward_gold, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    row.id,
    row.definitionId,
    row.occurrenceKey,
    row.renewableInstanceId,
    row.completedAt,
    row.rewardGold,
    row.createdAt,
  );
}

export async function hasHistoryOccurrence(db: Conn, definitionId: string, occurrenceKey: string): Promise<boolean> {
  const r = await db.getFirstAsync<{ id: string }>(
    `SELECT id FROM personal_quest_history WHERE definition_id = ? AND occurrence_key = ?`,
    definitionId,
    occurrenceKey,
  );
  return !!r;
}

export async function countHistoryRows(db: Conn, definitionId: string): Promise<number> {
  const r = await db.getFirstAsync<{ c: number }>(
    `SELECT COUNT(*) AS c FROM personal_quest_history WHERE definition_id = ?`,
    definitionId,
  );
  return Number(r?.c ?? 0);
}

export async function listHistory(
  db: Conn,
  definitionId?: string,
): Promise<
  Array<{
    id: string;
    definitionId: string;
    occurrenceKey: string;
    renewableInstanceId: string | null;
    completedAt: string;
    rewardGold: number;
  }>
> {
  const rows = definitionId
    ? await db.getAllAsync<Record<string, unknown>>(
        `SELECT * FROM personal_quest_history WHERE definition_id = ? ORDER BY completed_at DESC`,
        definitionId,
      )
    : await db.getAllAsync<Record<string, unknown>>(
        `SELECT * FROM personal_quest_history ORDER BY completed_at DESC`,
      );
  return rows.map((r) => ({
    id: String(r.id),
    definitionId: String(r.definition_id),
    occurrenceKey: String(r.occurrence_key),
    renewableInstanceId: r.renewable_instance_id != null ? String(r.renewable_instance_id) : null,
    completedAt: String(r.completed_at),
    rewardGold: Number(r.reward_gold ?? 0),
  }));
}

export async function listAllDefinitionsIncludingArchived(db: Conn): Promise<PersonalQuestDefinitionRow[]> {
  const rows = await db.getAllAsync<Record<string, unknown>>(
    `SELECT * FROM personal_quest_definitions ORDER BY created_at DESC`,
  );
  return rows.map(mapDef);
}