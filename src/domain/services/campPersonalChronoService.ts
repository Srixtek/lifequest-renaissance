import type { Db } from '../../data/db/client';
import * as renewableQuestRepo from '../../data/db/repositories/renewableQuestRepo';
import { parsePersonalQuestMeta } from './personalQuestEvidence';
import { PERSONAL_QUEST_TEMPLATE_ID } from './personalQuestTemplates';

type TimerMeta = { state: 'running' | 'stopped'; startedUtc: string; targetSec: number; partialBestSec?: number };

export type CampPersonalChronoRow = {
  instanceId: string;
  title: string;
  startedUtc: string | null;
  targetSec: number;
  status: 'running' | 'ready' | 'active_stopped';
};

/** Chronos persistants des objectifs personnels — projection Accueil (M7). */
export async function listCampPersonalChronos(db: Db): Promise<CampPersonalChronoRow[]> {
  const instances = await renewableQuestRepo.listInstances(db);
  const out: CampPersonalChronoRow[] = [];
  for (const row of instances) {
    if (row.templateId !== PERSONAL_QUEST_TEMPLATE_ID) continue;
    const meta = parsePersonalQuestMeta(row.progressJson);
    if (!meta || meta.validationKind !== 'persistent_timer') continue;
    const raw = row.progressJson ? (JSON.parse(row.progressJson) as Record<string, unknown>) : {};
    const timer = raw.timer as TimerMeta | undefined;
    if (row.status === 'ready') {
      out.push({
        instanceId: row.id,
        title: meta.title,
        startedUtc: null,
        targetSec: meta.timerTargetSec ?? timer?.targetSec ?? 600,
        status: 'ready',
      });
      continue;
    }
    if (row.status === 'active' && timer?.state === 'running') {
      out.push({
        instanceId: row.id,
        title: meta.title,
        startedUtc: timer.startedUtc,
        targetSec: timer.targetSec,
        status: 'running',
      });
    }
  }
  return out;
}