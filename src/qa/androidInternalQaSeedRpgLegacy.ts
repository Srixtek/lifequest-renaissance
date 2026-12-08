import type { Db } from '../data/db/client';
import type { ClassId } from '../domain/models/types';
import * as rpgRepo from '../data/db/repositories/rpgRepo';
import * as kingdomRepo from '../data/db/repositories/kingdomRepo';
import { confirmForgeCraft } from '../domain/services/forgeEquipmentService';
import { confirmUnlockHeroSkill } from '../domain/services/heroSkillService';
import { createId } from '../utils/id';

async function seedKingdom(db: Db) {
  const now = '2026-12-01T12:00:00.000Z';
  await kingdomRepo.setBuildingLevel(db, 'forge', 2, now);
  await kingdomRepo.setBuildingLevel(db, 'bastion', 1, now);
  await kingdomRepo.setBuildingLevel(db, 'remparts', 1, now);
  await kingdomRepo.setBuildingLevel(db, 'training', 1, now);
}

async function seedEconomy(db: Db) {
  const bal = await rpgRepo.getGoldBalance(db);
  if (bal < 120) {
    await rpgRepo.addGold(db, 200, 'internal_qa_seed', `internal-qa-gold-${createId()}`, new Date().toISOString());
  }
}

async function seedForgeAndSkills(db: Db, classId: ClassId) {
  for (const id of ['eq_dague_rustique']) {
    const row = await db.getFirstAsync<{ catalog_id: string }>(
      'SELECT catalog_id FROM forged_equipment WHERE catalog_id = ?',
      id,
    );
    if (!row) await confirmForgeCraft(db, id);
  }
  await confirmUnlockHeroSkill(db, classId, classId === 'rodeur' ? 'rod_1' : 'gar_1');
}

export async function seedRpgProgression(db: Db, classId: ClassId): Promise<void> {
  await seedEconomy(db);
  await seedKingdom(db);
  await seedForgeAndSkills(db, classId);
}