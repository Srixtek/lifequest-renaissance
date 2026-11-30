import type { Db } from '../client';
import type { SqlRunner } from '../sqlRunner';
import type { ClassId } from '../../../domain/models/types';

type Conn = Db | SqlRunner;

export interface HeroSkillUnlockRow {
  classId: ClassId;
  nodeId: string;
  unlockedAt: string;
}

export async function listHeroSkillUnlocks(db: Conn, classId: ClassId): Promise<HeroSkillUnlockRow[]> {
  const rows = await db.getAllAsync<Record<string, unknown>>(
    `SELECT class_id, node_id, unlocked_at FROM hero_skill_unlocks WHERE class_id = ? ORDER BY unlocked_at`,
    classId,
  );
  return rows.map((r) => ({
    classId: String(r.class_id) as ClassId,
    nodeId: String(r.node_id),
    unlockedAt: String(r.unlocked_at),
  }));
}

export async function hasHeroSkillUnlock(db: Conn, classId: ClassId, nodeId: string): Promise<boolean> {
  const row = await db.getFirstAsync<{ ok: number }>(
    `SELECT 1 AS ok FROM hero_skill_unlocks WHERE class_id = ? AND node_id = ?`,
    classId,
    nodeId,
  );
  return !!row;
}

export async function insertHeroSkillUnlock(
  db: Conn,
  classId: ClassId,
  nodeId: string,
  unlockedAt: string,
): Promise<'inserted' | 'duplicate'> {
  const existing = await hasHeroSkillUnlock(db, classId, nodeId);
  if (existing) return 'duplicate';
  await db.runAsync(
    `INSERT INTO hero_skill_unlocks (id, class_id, node_id, unlocked_at) VALUES (?, ?, ?, ?)`,
    `sk_${classId}_${nodeId}`,
    classId,
    nodeId,
    unlockedAt,
  );
  return 'inserted';
}