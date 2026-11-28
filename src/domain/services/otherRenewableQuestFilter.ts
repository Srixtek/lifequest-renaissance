import {
  DAILY_ONLY_TEMPLATES,
  isDailyEvidenceProof,
  isInternalEconomyProof,
  type RenewableProofKind,
} from '../../data/content/renewableQuestTemplates';
import type { RenewableBoardEntry } from './renewableQuestService';
import type { QuestBoardEntry } from './questService';

const WEEKLY_PROOFS: ReadonlySet<RenewableProofKind> = new Set([
  'weekly_walks',
  'weekly_calls',
  'weekly_divers',
]);

const DAILY_ONLY_IDS = new Set(DAILY_ONLY_TEMPLATES.map((t) => t.id));

/** Entrées du carnet renouvelable visibles dans « Autres quêtes » (hors missions jour/semaine et RPG interne). */
export function filterOtherRenewableEntries(entries: RenewableBoardEntry[]): RenewableBoardEntry[] {
  return entries.filter((e) => {
    if (isInternalEconomyProof(e.template.proof)) return false;
    if (WEEKLY_PROOFS.has(e.template.proof)) return false;
    if (isDailyEvidenceProof(e.template.proof)) return false;
    if (e.state !== 'offered' && e.state !== 'active' && e.state !== 'ready') return false;
    if (DAILY_ONLY_IDS.has(e.template.id) && e.state === 'offered') return false;
    return true;
  });
}

/** Légendes : disponibles ou en cours (pas l’historique terminé). */
export function filterLegendQuestEntries(entries: QuestBoardEntry[]): QuestBoardEntry[] {
  return entries.filter((e) => e.state === 'available' || e.state === 'accepted' || e.state === 'ready');
}

/** Gabarits encore proposables comme nouvelles offres renouvelables (hors déclaration habitude trop large). */
export function templateEligibleForNewRenewableOffer(templateId: string, proof: RenewableProofKind): boolean {
  if (isInternalEconomyProof(proof)) return false;
  if (proof === 'habit_declaration') return false;
  if (DAILY_ONLY_IDS.has(templateId)) return false;
  return true;
}