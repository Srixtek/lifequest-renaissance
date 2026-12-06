/**
 * Tableau de référence V1-11E — une seule source exportée pour rapport + simulateur.
 * Les montants effectifs passent par {@link computeSharedGoldGrant} et les services trackers.
 */
import { RENEWABLE_GOLD_DAILY_CAP } from '../../data/content/renewableQuestTemplates';
import {
  QUEST_BONUS_MULTIPLIER,
  REAL_ACTION_BASE_GOLD,
  REAL_ACTION_POLICY_VERSION,
  type RealActionKind,
} from '../services/realActionRewardPolicy';
import { PORN_RECORD_BONUS, PORN_STEP_GOLD, PORN_STEP_SEC } from '../rules/pornMain';
import { VAPE_RECORD_BONUS, VAPE_STEP_GOLD, VAPE_STEP_SEC } from '../rules/vapeMain';
import {
  SHARED_DAILY_GOLD_CAP,
  SHARED_DAILY_GOLD_MIN_BEYOND_SOFT,
  SHARED_DAILY_GOLD_SOFT_CAP,
} from '../services/goldDailyCap';

export const ECONOMY_BARÈMES_VERSION = 2;

export type EconomyReferenceRow = {
  action: string;
  conditions: string;
  goldNominal: number | string;
  goldEffective: string;
  xp: string;
  shards: string;
  frequency: string;
  limits: string;
  questBonus: string;
  compensation: string;
};

export function buildEconomyReferenceTable(): EconomyReferenceRow[] {
  const baseRows: EconomyReferenceRow[] = (
    Object.entries(REAL_ACTION_BASE_GOLD) as [RealActionKind, number][]
  ).map(([kind, gold]) => ({
    action: `real_action:${kind}`,
    conditions: 'Preuve unique, politique v' + REAL_ACTION_POLICY_VERSION + ' active',
    goldNominal: gold,
    goldEffective: `min(nominal, plafond partagé ${SHARED_DAILY_GOLD_CAP} + courbe douce)`,
    xp: '—',
    shards: '—',
    frequency: 'Par preuve',
    limits: `Plafond UTC partagé ; groupe divers/porn/vape via ledger dédié`,
    questBonus: `+${QUEST_BONUS_MULTIPLIER}× base nette si quête liée`,
    compensation: 'Annulation → compensation / dette',
  }));

  const trackerRows: EconomyReferenceRow[] = [
    {
      action: 'vape_step',
      conditions: `Palier ${VAPE_STEP_SEC / 60} min confirmé`,
      goldNominal: VAPE_STEP_GOLD,
      goldEffective: 'allocateSharedGoldClaim + ledger vape:*',
      xp: '—',
      shards: '—',
      frequency: 'Par palier validé',
      limits: 'Pas de double wallet real_action',
      questBonus: 'Quêtes renouvelables séparées',
      compensation: 'Paliers 0 or consommés si plafond',
    },
    {
      action: 'porn_step',
      conditions: `Palier ${PORN_STEP_SEC / 60} min confirmé`,
      goldNominal: PORN_STEP_GOLD,
      goldEffective: `${PORN_STEP_GOLD} or/palier théorique max ${Math.floor((24 * 3600) / PORN_STEP_SEC) * PORN_STEP_GOLD}/24h sans plafond`,
      xp: '—',
      shards: '—',
      frequency: 'Par palier',
      limits: 'Même plafond partagé',
      questBonus: '—',
      compensation: 'Record bonus séparé (unique)',
    },
    {
      action: 'porn_record_bonus',
      conditions: 'Seuil record franchi une fois',
      goldNominal: PORN_RECORD_BONUS.map((t) => `${t.minutes}m→${t.gold}`).join(', '),
      goldEffective: 'Priorité records avant paliers dans allocateSharedGoldClaim',
      xp: '—',
      shards: '—',
      frequency: 'Unique par seuil',
      limits: 'Non recrédité si 0 or plafond',
      questBonus: '—',
      compensation: '—',
    },
    {
      action: 'vape_record_bonus',
      conditions: 'Seuil record franchi une fois',
      goldNominal: VAPE_RECORD_BONUS.map((t) => `${t.minutes}m→${t.gold}`).join(', '),
      goldEffective: 'Idem porno',
      xp: '—',
      shards: '—',
      frequency: 'Unique',
      limits: 'Plafond partagé',
      questBonus: '—',
      compensation: '—',
    },
    {
      action: 'renewable_quest',
      conditions: 'Preuve quête après acceptation',
      goldNominal: '6–18 (template)',
      goldEffective: 'rewardGold soumis au plafond partagé',
      xp: '—',
      shards: '—',
      frequency: 'Par instance',
      limits: `Cap journalier ${RENEWABLE_GOLD_DAILY_CAP}`,
      questBonus: 'Pas de double base action réelle',
      compensation: 'Reclaim idempotent',
    },
    {
      action: 'alcohol_consumption',
      conditions: 'Saisie consommation',
      goldNominal: 0,
      goldEffective: '0 — jamais récompensé',
      xp: '—',
      shards: '—',
      frequency: '—',
      limits: 'Stats uniquement',
      questBonus: '—',
      compensation: '—',
    },
    {
      action: 'divers_custom_other',
      conditions: 'Libellé distinct même jour',
      goldNominal: REAL_ACTION_BASE_GOLD.divers_activity,
      goldEffective: '1× par libellé / jour (groupe économique)',
      xp: '—',
      shards: '—',
      frequency: '≤3 répétitions / activité catalogue ; custom par libellé',
      limits: 'Enregistrement possible sans or si plafond',
      questBonus: '1 preuve / activité / jour quête',
      compensation: 'Annulation libère preuve',
    },
  ];

  return [...baseRows, ...trackerRows];
}

export const CAP_POLICY_SUMMARY = {
  sharedSoftCap: SHARED_DAILY_GOLD_SOFT_CAP,
  sharedHardReference: SHARED_DAILY_GOLD_CAP,
  minBeyondSoft: SHARED_DAILY_GOLD_MIN_BEYOND_SOFT,
  questBonusMultiplier: QUEST_BONUS_MULTIPLIER,
  policyVersion: REAL_ACTION_POLICY_VERSION,
  barèmesVersion: ECONOMY_BARÈMES_VERSION,
} as const;