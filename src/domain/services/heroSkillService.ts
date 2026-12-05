import type { Db } from '../../data/db/client';
import type { SqlRunner } from '../../data/db/sqlRunner';
import {
  HERO_SKILL_TREES,
  heroSkillPointsBudget,
  skillNode,
  type HeroSkillNode,
  type SkillNodeEffect,
} from '../../data/content/heroSkillTree';
import * as heroSkillsRepo from '../../data/db/repositories/heroSkillsRepo';
import * as rpgRepo from '../../data/db/repositories/rpgRepo';
import type { ClassId } from '../models/types';

type Conn = Db | SqlRunner;

export type SkillNodeState = 'locked' | 'available' | 'acquired';

export interface HeroSkillBoard {
  classId: ClassId;
  level: number;
  pointsSpent: number;
  pointsBudget: number;
  pointsAvailable: number;
  ultimateUnlocked: boolean;
  nodes: Array<HeroSkillNode & { state: SkillNodeState }>;
  aggregatedEffect: SkillNodeEffect;
}

function prerequisitesMet(unlocked: Set<string>, node: HeroSkillNode): boolean {
  return node.requires.every((r) => unlocked.has(r));
}

export function buildSkillBoard(classId: ClassId, level: number, unlockedIds: string[]): HeroSkillBoard {
  const tree = HERO_SKILL_TREES[classId];
  const unlocked = new Set(unlockedIds);
  const budget = heroSkillPointsBudget(level);
  const spent = unlockedIds.length;
  const nodes = tree.map((n) => {
    let state: SkillNodeState = 'locked';
    if (unlocked.has(n.id)) state = 'acquired';
    else if (spent + n.cost <= budget && prerequisitesMet(unlocked, n)) state = 'available';
    return { ...n, state };
  });
  const aggregated: SkillNodeEffect = {};
  for (const id of unlockedIds) {
    const n = skillNode(classId, id);
    if (!n) continue;
    const e = n.effect;
    if (e.attackBonus) aggregated.attackBonus = (aggregated.attackBonus ?? 0) + e.attackBonus;
    if (e.hpBonus) aggregated.hpBonus = (aggregated.hpBonus ?? 0) + e.hpBonus;
    if (e.defenseBonus) aggregated.defenseBonus = (aggregated.defenseBonus ?? 0) + e.defenseBonus;
    if (e.concentrationBonus) aggregated.concentrationBonus = (aggregated.concentrationBonus ?? 0) + e.concentrationBonus;
    if (e.skillDamageBonus) aggregated.skillDamageBonus = (aggregated.skillDamageBonus ?? 0) + e.skillDamageBonus;
    if (e.penetrationBonus) aggregated.penetrationBonus = (aggregated.penetrationBonus ?? 0) + e.penetrationBonus;
    if (e.skillHealBonus) aggregated.skillHealBonus = (aggregated.skillHealBonus ?? 0) + e.skillHealBonus;
    if (e.ultimateUnlock) aggregated.ultimateUnlock = true;
  }
  return {
    classId,
    level,
    pointsSpent: spent,
    pointsBudget: budget,
    pointsAvailable: Math.max(0, budget - spent),
    ultimateUnlocked: !!aggregated.ultimateUnlock,
    nodes,
    aggregatedEffect: aggregated,
  };
}

export async function getHeroSkillBoard(db: Conn, classId: ClassId): Promise<HeroSkillBoard> {
  const char = await rpgRepo.getCharacter(db);
  const rows = await heroSkillsRepo.listHeroSkillUnlocks(db, classId);
  return buildSkillBoard(classId, char.level, rows.map((r) => r.nodeId));
}

export type UnlockSkillResult =
  | { ok: true; message: string }
  | { ok: false; code: string; message: string };

export async function confirmUnlockHeroSkill(
  db: Db,
  classId: ClassId,
  nodeId: string,
): Promise<UnlockSkillResult> {
  const node = skillNode(classId, nodeId);
  if (!node) return { ok: false, code: 'unknown', message: 'Compétence inconnue.' };
  let result: UnlockSkillResult = { ok: false, code: 'locked', message: 'Déblocage impossible.' };
  await db.withExclusiveTransactionAsync(async (tx) => {
    const char = await rpgRepo.getCharacter(tx);
    const rows = await heroSkillsRepo.listHeroSkillUnlocks(tx, classId);
    const board = buildSkillBoard(classId, char.level, rows.map((r) => r.nodeId));
    const view = board.nodes.find((n) => n.id === nodeId);
    if (view?.state === 'acquired') {
      result = { ok: true, message: `${node.name} déjà acquise.` };
      return;
    }
    if (board.pointsSpent > board.pointsBudget && view?.state !== 'acquired') {
      result = {
        ok: false,
        code: 'budget_legacy',
        message:
          'Compétences acquises conservées — nouveaux déblocages indisponibles tant que le budget niveau est dépassé (régularisation naturelle par XP).',
      };
      return;
    }
    if (!view || view.state !== 'available') {
      result = { ok: false, code: 'locked', message: 'Prérequis ou points insuffisants.' };
      return;
    }
    const ins = await heroSkillsRepo.insertHeroSkillUnlock(tx, classId, nodeId, new Date().toISOString());
    if (ins === 'duplicate') {
      result = { ok: true, message: `${node.name} déjà acquise.` };
      return;
    }
    result = { ok: true, message: `${node.name} — ${node.description}` };
  });
  return result;
}

/** Budget historique dépassé (rétro-compat) : les acquis restent, pas de suppression auto. */
export async function isHeroSkillBudgetOverCommitted(db: Conn, classId: ClassId): Promise<boolean> {
  const char = await rpgRepo.getCharacter(db);
  const rows = await heroSkillsRepo.listHeroSkillUnlocks(db, classId);
  const board = buildSkillBoard(classId, char.level, rows.map((r) => r.nodeId));
  return board.pointsSpent > board.pointsBudget;
}

/** Non destructif — ne supprime jamais de déblocage (V1-11C checkpoint A). */
export async function syncRetroSkillPoints(db: Conn, classId: ClassId): Promise<void> {
  void (await isHeroSkillBudgetOverCommitted(db, classId));
}