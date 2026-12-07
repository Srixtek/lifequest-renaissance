/** Règles pures du chrono principal pornographie (aucune I/O). */

export const PORN_STEP_SEC = 30 * 60;
/** Or par palier confirmé legacy (petit : le plafond journalier partagé borne le total). */
export const PORN_STEP_GOLD = 2;

/** Version barème paliers (sessions existantes conservent leur politique en base). */
export const PORN_REWARD_RULES_VERSION = 2;

export type PornTierPolicy = 'legacy_30m' | 'mixed_v1';

/** Nouvelles sessions (11E-R) : paliers mixtes ; historique conserve {@link legacy_30m}. */
export const PORN_DEFAULT_TIER_POLICY: PornTierPolicy = 'mixed_v1';

/** Court (30–90 min) puis espacement jusqu'à 90 j — évite les milliers de micro-paliers. */
export const PORN_MIXED_TIER_SEC: readonly number[] = [
  30 * 60,
  60 * 60,
  90 * 60,
  2 * 3600,
  3 * 3600,
  4 * 3600,
  6 * 3600,
  8 * 3600,
  12 * 3600,
  24 * 3600,
  48 * 3600,
  72 * 3600,
  7 * 86400,
  14 * 86400,
  30 * 86400,
  90 * 86400,
];

/** Seuils de record (minutes) qui déclenchent un bonus unique et définitif. */
export const PORN_RECORD_BONUS: ReadonlyArray<{ minutes: number; gold: number }> = [
  { minutes: 60, gold: 4 },
  { minutes: 120, gold: 5 },
  { minutes: 240, gold: 6 },
  { minutes: 480, gold: 8 },
  { minutes: 720, gold: 10 },
  { minutes: 1440, gold: 12 },
  { minutes: 2880, gold: 15 },
  { minutes: 4320, gold: 15 },
  { minutes: 10080, gold: 20 },
];

export interface SafeElapsed {
  sec: number;
  /** Horodatage illisible ou horloge antérieure au départ : aucune durée inventée. */
  anomaly: boolean;
}

export function safeElapsedSec(startedAtIso: string, endMs: number): SafeElapsed {
  const start = Date.parse(startedAtIso);
  if (!Number.isFinite(start) || !Number.isFinite(endMs)) return { sec: 0, anomaly: true };
  if (endMs < start) return { sec: 0, anomaly: true };
  return { sec: Math.floor((endMs - start) / 1000), anomaly: false };
}

/** Or nominal palier — mixed_v1 croît avec l'espacement ; legacy reste plat. */
export function pornStepConfiguredGold(step: number, policy: PornTierPolicy = 'legacy_30m'): number {
  if (policy === 'legacy_30m') return PORN_STEP_GOLD;
  if (step <= 3) return 2;
  if (step <= 6) return 3;
  if (step <= 10) return 4;
  if (step <= 12) return 5;
  return 6;
}

export function stepsReachedForPolicy(durationSec: number, policy: PornTierPolicy = 'legacy_30m'): number {
  if (!Number.isFinite(durationSec) || durationSec <= 0) return 0;
  if (policy === 'legacy_30m') {
    if (durationSec < PORN_STEP_SEC) return 0;
    return Math.floor(durationSec / PORN_STEP_SEC);
  }
  let n = 0;
  for (const t of PORN_MIXED_TIER_SEC) {
    if (durationSec >= t) n += 1;
    else break;
  }
  return n;
}

/** @deprecated Préférer {@link stepsReachedForPolicy} avec la politique de session. */
export function stepsReached(durationSec: number): number {
  return stepsReachedForPolicy(durationSec, 'legacy_30m');
}

export function mixedV1MaxTierCount(): number {
  return PORN_MIXED_TIER_SEC.length;
}

export function allMixedV1TiersReached(durationSec: number): boolean {
  return stepsReachedForPolicy(durationSec, 'mixed_v1') >= PORN_MIXED_TIER_SEC.length;
}

export function stepThresholdSec(step: number, policy: PornTierPolicy = 'legacy_30m'): number {
  if (policy === 'mixed_v1') {
    if (step < 1) return 0;
    const t = PORN_MIXED_TIER_SEC[step - 1];
    if (t != null) return t;
    return PORN_MIXED_TIER_SEC[PORN_MIXED_TIER_SEC.length - 1]!;
  }
  return step * PORN_STEP_SEC;
}

export function stepLabel(step: number, policy: PornTierPolicy = 'legacy_30m'): string {
  if (policy === 'mixed_v1') return formatDuration(stepThresholdSec(step, policy));
  const totalMin = (step * 30) as number;
  const h = Math.floor(totalMin / 60);
  const m = totalMin % 60;
  if (h === 0) return `${m} min`;
  if (m === 0) return `${h} h`;
  return `${h} h ${String(m).padStart(2, '0')}`;
}

export interface NextStep {
  step: number;
  label: string;
  remainingSec: number;
  progress: number;
  /** mixed_v1 : plus de palier espacé après 90 j. */
  allTiersReached?: boolean;
}

export function nextStepInfo(durationSec: number, policy: PornTierPolicy = 'legacy_30m'): NextStep {
  const safe = Number.isFinite(durationSec) && durationSec > 0 ? durationSec : 0;
  const reached = stepsReachedForPolicy(safe, policy);
  if (policy === 'mixed_v1' && reached >= PORN_MIXED_TIER_SEC.length) {
    return {
      step: reached,
      label: 'Tous les paliers atteints',
      remainingSec: 0,
      progress: 1,
      allTiersReached: true,
    };
  }
  const step = reached + 1;
  const prevSec = reached > 0 ? stepThresholdSec(reached, policy) : 0;
  const nextSec = stepThresholdSec(step, policy);
  const span = Math.max(1, nextSec - prevSec);
  const into = safe - prevSec;
  return {
    step,
    label: stepLabel(step, policy),
    remainingSec: Math.max(0, nextSec - safe),
    progress: Math.min(1, into / span),
  };
}

/**
 * Seuils franchis qui constituent un vrai nouveau record : durée atteinte ET supérieure
 * au meilleur intervalle précédent. Chaque seuil n'est récompensé qu'une fois (voir claims).
 */
export function recordThresholdsCrossed(
  durationSec: number,
  priorBestSec: number,
): Array<{ minutes: number; gold: number }> {
  if (!Number.isFinite(durationSec) || durationSec <= 0) return [];
  return PORN_RECORD_BONUS.filter((t) => durationSec >= t.minutes * 60 && t.minutes * 60 > priorBestSec);
}

export function stepLedgerKey(sessionId: string, step: number): string {
  return `porn:main:${sessionId}:step:${step}`;
}

export function recordLedgerKey(thresholdMinutes: number): string {
  return `porn:record:${thresholdMinutes}`;
}

export function formatDuration(totalSec: number): string {
  const s = Math.max(0, Math.floor(totalSec));
  const d = Math.floor(s / 86400);
  const h = Math.floor((s % 86400) / 3600);
  const m = Math.floor((s % 3600) / 60);
  if (d > 0) return `${d} j ${h} h`;
  if (h > 0) return `${h} h ${String(m).padStart(2, '0')} min`;
  if (m > 0) return `${m} min`;
  return `${s} s`;
}

/** Paliers traités par confirmation : borne le travail SQLite pour un intervalle de plusieurs mois. Le reste reste à valider. */
export const MAX_STEPS_PER_CLAIM = 2000;

export interface ClaimAllocation {
  /** Bonus de record réellement payés (or > 0) : un bonus à 0 or n'est jamais consommé. */
  records: Array<{ minutes: number; gold: number }>;
  /** Paliers payés (or > 0). */
  paidSteps: Array<{ step: number; gold: number }>;
  /** Paliers validés à 0 or (plafond atteint) : consommés, jamais payés plus tard. */
  zeroGoldSteps: number[];
  granted: number;
}

/**
 * Répartition d'un plafond d'or restant : bonus de record d'abord, puis paliers dans l'ordre.
 * Unique source de vérité pour l'aperçu (UI) et la réclamation (même résultat, même ordre).
 */
export function allocateClaim(
  records: ReadonlyArray<{ minutes: number; gold: number }>,
  stepNumbers: ReadonlyArray<number>,
  remainingGold: number,
): ClaimAllocation {
  let left = Math.max(0, Math.floor(remainingGold));
  const out: ClaimAllocation = { records: [], paidSteps: [], zeroGoldSteps: [], granted: 0 };
  for (const r of records) {
    const gold = Math.min(r.gold, left);
    if (gold <= 0) continue;
    out.records.push({ minutes: r.minutes, gold });
    out.granted += gold;
    left -= gold;
  }
  for (const step of stepNumbers) {
    const gold = Math.min(PORN_STEP_GOLD, left);
    if (gold > 0) {
      out.paidSteps.push({ step, gold });
      out.granted += gold;
      left -= gold;
    } else {
      out.zeroGoldSteps.push(step);
    }
  }
  return out;
}

export interface ClaimOfferTexts {
  summary: string;
  confirmLabel: string;
  zeroGold: boolean;
}

/** Textes de l'offre de validation : jamais de promesse d'or ou de bonus que le plafond du jour interdit. */
export type TierTimelineChip = {
  step: number;
  label: string;
  status: 'reached' | 'next' | 'ahead';
};

/** Paliers 30 min autour du palier courant — évite des centaines de pastilles sur de longues sessions. */
export function compactTierTimeline(durationSec: number, maxChips = 7, policy: PornTierPolicy = 'legacy_30m'): TierTimelineChip[] {
  const safe = Math.max(0, Math.floor(durationSec));
  const reached = stepsReachedForPolicy(safe, policy);
  const maxStep = policy === 'mixed_v1' ? PORN_MIXED_TIER_SEC.length : null;
  if (policy === 'mixed_v1' && reached >= PORN_MIXED_TIER_SEC.length) {
    const from = Math.max(1, PORN_MIXED_TIER_SEC.length - maxChips + 1);
    const out: TierTimelineChip[] = [];
    for (let step = from; step <= PORN_MIXED_TIER_SEC.length; step++) {
      out.push({ step, label: stepLabel(step, policy), status: 'reached' });
    }
    return out;
  }
  let focus = Math.max(1, reached + 1);
  if (maxStep != null) focus = Math.min(focus, maxStep);
  const half = Math.floor(maxChips / 2);
  const from = Math.max(1, focus - half);
  let to = from + maxChips - 1;
  if (maxStep != null) to = Math.min(to, maxStep);
  const out: TierTimelineChip[] = [];
  for (let step = from; step <= to; step++) {
    out.push({
      step,
      label: stepLabel(step, policy),
      status: step <= reached ? 'reached' : step === focus ? 'next' : 'ahead',
    });
  }
  return out;
}

export function claimOfferTexts(o: {
  stepsPending: number;
  recordBonusCount: number;
  creditableGold: number;
  dailyGoldRemaining: number;
  dailyGoldCap: number;
  tierPolicy?: PornTierPolicy;
}): ClaimOfferTexts {
  const tierWord =
    o.tierPolicy === 'mixed_v1'
      ? `${o.stepsPending} palier${o.stepsPending > 1 ? 's' : ''} espacé${o.stepsPending > 1 ? 's' : ''}`
      : `${o.stepsPending} palier${o.stepsPending > 1 ? 's' : ''} de 30 min`;
  const steps = tierWord;
  if (o.creditableGold <= 0) {
    return {
      zeroGold: true,
      summary:
        `${steps} atteint${o.stepsPending > 1 ? 's' : ''}. Plafond d'or du jour atteint (${o.dailyGoldCap} or) : ` +
        'tu peux valider, 0 or (plafond atteint). Une fois validé, un palier ne rapporte plus jamais d\'or.',
      confirmLabel: 'Oui, valider (0 or)',
    };
  }
  const bonus = o.recordBonusCount > 0 ? ' + bonus de record' : '';
  const base = o.stepsPending > 0 ? `${steps} à confirmer${bonus}` : `Bonus de record à confirmer`;
  return {
    zeroGold: false,
    summary: `${base} : +${o.creditableGold} or (plafond du jour : ${o.dailyGoldRemaining} or restants).`,
    confirmLabel: `Oui, je confirme (+${o.creditableGold} or)`,
  };
}
