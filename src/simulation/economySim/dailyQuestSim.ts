import type { Db } from '../../data/db/client';
import { acceptDailyQuest, getDailyQuestBlock } from '../../domain/services/dailyQuestService';
import { claimRenewableQuest } from '../../domain/services/renewableQuestService';

const AUTO_ACCEPT_TEMPLATES = new Set([
  'dq_divers_activity',
  'dq_sport_walking',
  'dq_sport_pushups',
  'dq_proches_call',
]);

export type DailyQuestSimOpts = {
  now: Date;
  timeZone: string;
  dayStartHour: number;
};

/** Accepte les offres du jour compatibles, exécute les habitudes, puis réclame si preuve satisfaite. */
export async function runDailyQuestDay(
  db: Db,
  o: DailyQuestSimOpts,
  runHabits: () => Promise<void>,
): Promise<string[]> {
  const trace: string[] = [];
  const block = await getDailyQuestBlock(db, o);
  const instanceIds: string[] = [];
  for (const card of block.cards) {
    if (card.state !== 'offered' || card.carriedOver) continue;
    if (!AUTO_ACCEPT_TEMPLATES.has(card.template.id)) continue;
    const acc = await acceptDailyQuest(db, card.offerId, o);
    if (acc.ok) {
      instanceIds.push(acc.instanceId);
      trace.push(`accept:${card.template.id}`);
    }
  }
  await runHabits();
  for (const inst of instanceIds) {
    const claim = await claimRenewableQuest(db, inst, o.now);
    if (claim.ok) trace.push(`claim:${inst}:${claim.gold ?? 0}`);
  }
  return trace;
}