import type { ClassId } from '../models/types';
import {
  CAMPAIGN_ENEMY_DEFS,
  type CampaignEnemyId,
} from '../../data/content/eloriaCampaign';
import {
  CONCENTRATION_MAX,
  CONCENTRATION_START,
  DEFEND_CONCENTRATION_GAIN,
  DEFEND_DAMAGE_FACTOR,
  ENEMY_BRACE_CHIP_DAMAGE,
  ENEMY_BRACE_DAMAGE_FACTOR,
  ENEMY_DEFS,
  GUARDIAN_DEFEND_FACTOR,
  HERO_BASE_DAMAGE,
  HERO_BASE_HP,
  RECKLESS_BRACE_BONUS,
  RECKLESS_HEAVY_BONUS,
  SKILL_CONCENTRATION_COST,
  THORN_GUARDIAN_ID,
  type EnemyId,
} from '../../data/content/kingdom';
import type { KingdomCombatBonuses } from '../../data/content/kingdomBuildings';
import {
  ULTIMATE_GAUGE_COST,
  ULTIMATE_GAUGE_MAX,
  type SkillNodeEffect,
  ULTIMATE_LABEL,
} from '../../data/content/heroSkillTree';

export type EnemyIntent = 'normal' | 'heavy' | 'brace';
export type CombatAction = 'attack' | 'defend' | 'skill' | 'ultimate' | 'potion_heal' | 'potion_focus' | 'potion_guard';
export type CombatOutcome = 'victory' | 'defeat' | null;

export type CombatFxPulse = {
  kind:
    | 'player_strike'
    | 'player_guard'
    | 'enemy_strike'
    | 'player_skill'
    | 'player_ultimate'
    | 'player_heal'
    | 'player_potion'
    | 'outcome_win'
    | 'outcome_lose';
  damage?: number;
  heal?: number;
};

export interface CombatSnapshot {
  heroHp: number;
  heroHpMax: number;
  enemyHp: number;
  enemyHpMax: number;
  turnNumber: number;
  enemyIntent: EnemyIntent;
  enemyIntentIndex: number;
  enemyId: EnemyId;
  enemyPhase: number;
  concentration: number;
  ultimateGauge: number;
  potionGuardTurns: number;
  heroGuarding: boolean;
  outcome: CombatOutcome;
  log: string[];
  /** Dernier signal visuel/audio structuré (persisté dans log_json via codec). */
  lastFx?: CombatFxPulse | null;
  /** Séquence ordonnée du dernier tour (héros puis riposte ennemie). */
  fxSequence?: CombatFxPulse[] | null;
}

export interface CombatDerivedStats {
  baseDamage: number;
  /** Bonus dégâts bâtiment forge (pas l’arme). */
  forgeLevel: number;
  /** Remparts du bastion — réduit les dégâts encaissés (défaut 0). */
  rempartsLevel?: number;
  /** Bonus entraînement + concentration équipement au départ du combat. */
  trainingLevel?: number;
  bastionHpBonus?: number;
  equipmentAttack?: number;
  equipmentHp?: number;
  /** Réduction supplémentaire (niveaux défense équipement). */
  equipmentDefense?: number;
  equipmentConcentration?: number;
  classId: ClassId;
  skillModifiers?: SkillNodeEffect;
}

function normalizeBonuses(input: number | KingdomCombatBonuses): KingdomCombatBonuses {
  if (typeof input === 'number') {
    return { forgeLevel: input, bastionLevel: 0, rempartsLevel: 0, trainingLevel: 0 };
  }
  return input;
}

export function combatStatsFromBonuses(bonuses: KingdomCombatBonuses, classId: ClassId): CombatDerivedStats {
  return {
    baseDamage: HERO_BASE_DAMAGE,
    forgeLevel: bonuses.forgeLevel,
    rempartsLevel: bonuses.rempartsLevel,
    trainingLevel: bonuses.trainingLevel,
    bastionHpBonus: bonuses.bastionLevel * 2,
    equipmentAttack: 0,
    equipmentHp: 0,
    equipmentDefense: 0,
    equipmentConcentration: 0,
    classId,
  };
}

function enemyDef(id: EnemyId) {
  return ENEMY_DEFS[id] ?? ENEMY_DEFS[THORN_GUARDIAN_ID];
}

function campaignEnemyDef(id: EnemyId) {
  return CAMPAIGN_ENEMY_DEFS[id as CampaignEnemyId];
}

function intentPatternFor(state: Pick<CombatSnapshot, 'enemyId' | 'enemyPhase'>): ReadonlyArray<EnemyIntent> {
  const boss = campaignEnemyDef(state.enemyId);
  if (state.enemyPhase >= 1 && boss?.bossPhaseShift) return boss.bossPhaseShift.intentPattern;
  return enemyDef(state.enemyId).intentPattern;
}

function shouldEnterBossPhase(state: CombatSnapshot): boolean {
  const boss = campaignEnemyDef(state.enemyId);
  if (!boss?.bossPhaseShift || state.enemyPhase >= 1 || state.enemyHpMax <= 0) return false;
  if (state.enemyHp <= 0) return false;
  return state.enemyHp / state.enemyHpMax <= boss.bossPhaseShift.hpRatio;
}

function enterBossPhaseAtTurnEnd(state: CombatSnapshot): CombatSnapshot {
  const boss = campaignEnemyDef(state.enemyId);
  if (!boss?.bossPhaseShift) return state;
  const pattern = boss.bossPhaseShift.intentPattern;
  const first = pattern[0] ?? 'normal';
  return {
    ...state,
    enemyPhase: 1,
    enemyIntentIndex: 0,
    enemyIntent: first,
    log: [...state.log, boss.bossPhaseShift.announceLog],
  };
}

function skillLabel(classId: ClassId): string {
  switch (classId) {
    case 'rodeur':
      return 'Tir précis';
    case 'gardien':
      return 'Rempart';
    case 'sage':
      return 'Soin des branches';
    case 'artisan':
      return 'Coup de forge';
    default:
      return 'Compétence';
  }
}

function intentLabel(intent: EnemyIntent): string {
  switch (intent) {
    case 'heavy':
      return 'frappe lourde annoncée';
    case 'brace':
      return 'se met en défense';
    default:
      return 'attaque normale';
  }
}

export function createInitialCombat(
  bonusesOrForge: number | KingdomCombatBonuses | CombatDerivedStats,
  enemyId: EnemyId = THORN_GUARDIAN_ID,
  introHint?: string,
  classIdFallback: ClassId = 'rodeur',
): CombatSnapshot {
  const stats: CombatDerivedStats =
    typeof bonusesOrForge === 'object' && 'classId' in bonusesOrForge && 'baseDamage' in bonusesOrForge
      ? bonusesOrForge
      : (() => {
          const derived = combatStatsFromBonuses(
            normalizeBonuses(bonusesOrForge as number | KingdomCombatBonuses),
            classIdFallback,
          );
          return derived;
        })();
  const skillHp = stats.skillModifiers?.hpBonus ?? 0;
  const heroHpMax =
  HERO_BASE_HP + (stats.bastionHpBonus ?? 0) + (stats.equipmentHp ?? 0) + skillHp;
  const def = enemyDef(enemyId);
  const firstIntent = def.intentPattern[0] ?? 'normal';
  const intro =
    introHint ??
    (enemyId === THORN_GUARDIAN_ID || enemyId === 'mist_wolf'
      ? `${def.name} bloque l'entrée du bastion.`
      : `${def.name} t'attend dans la forêt.`);
  return {
    heroHp: heroHpMax,
    heroHpMax,
    enemyHp: def.baseHp,
    enemyHpMax: def.baseHp,
    turnNumber: 1,
    enemyIntent: firstIntent,
    enemyIntentIndex: 0,
    enemyId,
    enemyPhase: 0,
    concentration: Math.min(
      CONCENTRATION_MAX,
      CONCENTRATION_START +
        (stats.trainingLevel ?? 0) +
        (stats.equipmentConcentration ?? 0) +
        (stats.skillModifiers?.concentrationBonus ?? 0),
    ),
    ultimateGauge: 0,
    potionGuardTurns: 0,
    heroGuarding: false,
    outcome: null,
    log: [`${intro} Intention : ${intentLabel(firstIntent)}.`],
    lastFx: null,
    fxSequence: null,
  };
}

function heroDamage(stats: CombatDerivedStats, skill: boolean): number {
  const mod = stats.skillModifiers;
  let dmg =
    stats.baseDamage +
    stats.forgeLevel +
    (stats.equipmentAttack ?? 0) +
    (mod?.attackBonus ?? 0);
  if (skill) {
    dmg += mod?.skillDamageBonus ?? 0;
    switch (stats.classId) {
      case 'rodeur':
        dmg += 4;
        break;
      case 'gardien':
        dmg += 2;
        break;
      case 'sage':
        dmg += 1;
        break;
      case 'artisan':
        dmg += 2 + stats.forgeLevel;
        break;
      default:
        break;
    }
  }
  return Math.max(1, dmg);
}

function applyDamageToEnemy(
  hp: number,
  rawDamage: number,
  enemyIntent: EnemyIntent,
): { hp: number; dealt: number } {
  let factor = 1;
  if (enemyIntent === 'brace') factor = ENEMY_BRACE_DAMAGE_FACTOR;
  const dealt = Math.max(1, Math.floor(rawDamage * factor));
  return { hp: Math.max(0, hp - dealt), dealt };
}

function enemyDamage(
  def: (typeof ENEMY_DEFS)[EnemyId],
  intent: EnemyIntent,
  heroGuarding: boolean,
  guardianSkill: boolean,
  rempartsLevel = 0,
  equipmentDefense = 0,
): number {
  if (intent === 'brace') return ENEMY_BRACE_CHIP_DAMAGE;
  const raw = intent === 'heavy' ? def.heavyDamage : def.normalDamage;
  const rempartsFactor = Math.max(0.65, 1 - rempartsLevel * 0.08 - equipmentDefense * 0.04);
  if (guardianSkill) return Math.max(1, Math.floor(raw * GUARDIAN_DEFEND_FACTOR * rempartsFactor));
  if (heroGuarding) return Math.max(1, Math.floor(raw * DEFEND_DAMAGE_FACTOR * rempartsFactor));
  return Math.max(1, Math.floor(raw * (rempartsLevel > 0 ? Math.max(0.92, 1 - rempartsLevel * 0.04) : 1)));
}

function advanceIntent(
  state: Pick<CombatSnapshot, 'enemyId' | 'enemyPhase' | 'enemyIntentIndex'>,
): { intent: EnemyIntent; index: number } {
  const pattern = intentPatternFor(state);
  if (!pattern.length) return { intent: 'normal', index: 0 };
  const nextIndex = (state.enemyIntentIndex + 1) % pattern.length;
  return { intent: pattern[nextIndex] ?? 'normal', index: nextIndex };
}

export function skillAffordable(state: CombatSnapshot): boolean {
  return state.concentration >= SKILL_CONCENTRATION_COST;
}

export function ultimateReady(state: CombatSnapshot, stats: CombatDerivedStats): boolean {
  return !!(stats.skillModifiers?.ultimateUnlock && state.ultimateGauge >= ULTIMATE_GAUGE_COST);
}

function ultimateGain(action: CombatAction): number {
  switch (action) {
    case 'attack':
      return 18;
    case 'defend':
      return 12;
    case 'skill':
      return 22;
    default:
      return 0;
  }
}

export type BuildCombatFxOpts = {
  action: CombatAction;
  pendingFx: 'hit' | 'defend' | null;
  enemyDmg: number;
  playerDamage?: number;
  healAmount?: number;
  outcome?: 'victory' | 'defeat';
};

/** Séquence FX d'un tour (héros → riposte → issue éventuelle). */
export function buildCombatFxSequence(opts: BuildCombatFxOpts): CombatFxPulse[] {
  const { action, pendingFx, enemyDmg, healAmount, outcome, playerDamage } = opts;
  const seq: CombatFxPulse[] = [];
  const strikeDmg = playerDamage != null && playerDamage > 0 ? playerDamage : undefined;
  if (action === 'potion_heal' && healAmount && healAmount > 0) {
    seq.push({ kind: 'player_heal', heal: healAmount });
  } else if (action === 'potion_focus') {
    seq.push({ kind: 'player_potion' });
  } else if (action === 'potion_guard') {
    seq.push({ kind: 'player_guard' });
  } else if (action === 'ultimate') {
    seq.push(
      pendingFx === 'defend' ? { kind: 'player_guard' } : { kind: 'player_ultimate', damage: strikeDmg },
    );
  } else if (action === 'skill') {
    if (healAmount && healAmount > 0) seq.push({ kind: 'player_heal', heal: healAmount });
    else if (pendingFx === 'hit') seq.push({ kind: 'player_skill', damage: strikeDmg });
    else if (pendingFx === 'defend') seq.push({ kind: 'player_guard' });
    else seq.push({ kind: 'player_skill', damage: strikeDmg });
  } else if (pendingFx === 'hit') {
    seq.push({ kind: 'player_strike', damage: strikeDmg });
  } else if (pendingFx === 'defend') {
    seq.push({ kind: 'player_guard' });
  }
  if (enemyDmg > 0) seq.push({ kind: 'enemy_strike', damage: enemyDmg });
  if (outcome === 'victory') seq.push({ kind: 'outcome_win' });
  if (outcome === 'defeat') seq.push({ kind: 'outcome_lose' });
  return seq;
}

/** Rétrocompat tests V1-09E. */
export function buildTurnFxSequence(pendingFx: 'hit' | 'defend' | null, enemyDmg: number): CombatFxPulse[] {
  const action: CombatAction = pendingFx === 'defend' ? 'defend' : 'attack';
  return buildCombatFxSequence({ action, pendingFx, enemyDmg });
}

function applyFxToSnapshot(next: CombatSnapshot, seq: CombatFxPulse[]): void {
  next.fxSequence = seq.length > 0 ? seq : null;
  next.lastFx = seq.length > 0 ? seq[seq.length - 1]! : null;
}

export function applyBracePenetration(raw: number, intent: EnemyIntent, penetration: number): number {
  if (intent !== 'brace' || penetration <= 0) return raw;
  const penStrength = Math.min(1, penetration * 0.25);
  const effectiveFactor = ENEMY_BRACE_DAMAGE_FACTOR + (1 - ENEMY_BRACE_DAMAGE_FACTOR) * penStrength;
  return Math.floor(raw * effectiveFactor);
}

export function applyPlayerAction(
  state: CombatSnapshot,
  action: CombatAction,
  stats: CombatDerivedStats,
): CombatSnapshot {
  if (state.outcome) return state;

  const def = enemyDef(state.enemyId);
  const next: CombatSnapshot = {
    ...state,
    log: [...state.log],
    heroGuarding: false,
  };

  let guardianSkillGuard = false;
  let pendingFx: 'hit' | 'defend' | null = null;
  let playerDealt = 0;
  const penetration = stats.skillModifiers?.penetrationBonus ?? 0;
  let potionGuardThisTurn = false;
  let healFxAmount = 0;

  if (action === 'potion_heal' || action === 'potion_focus' || action === 'potion_guard') {
    if (action === 'potion_heal') {
      const heal = 18;
      const before = next.heroHp;
      next.heroHp = Math.min(next.heroHpMax, next.heroHp + heal);
      healFxAmount = next.heroHp - before;
      next.log.push(`Potion de soin : +${healFxAmount} PV.`);
    } else if (action === 'potion_focus') {
      const before = next.concentration;
      next.concentration = Math.min(CONCENTRATION_MAX, next.concentration + 2);
      next.log.push(`Élixir de concentration : +${next.concentration - before}.`);
    } else {
      next.potionGuardTurns = 0;
      next.heroGuarding = true;
      potionGuardThisTurn = true;
      next.log.push('Tincture de protection : garde renforcée ce tour.');
      pendingFx = 'defend';
    }
  } else if (action === 'ultimate') {
    if (!ultimateReady(next, stats)) {
      return { ...state, log: [...state.log, 'Ultime non prêt — débloque-le et remplis la jauge.'] };
    }
    next.ultimateGauge -= ULTIMATE_GAUGE_COST;
    const label = ULTIMATE_LABEL[stats.classId] ?? 'Ultime';
    switch (stats.classId) {
      case 'rodeur': {
        let total = 0;
        for (let i = 0; i < 3; i += 1) {
          const dmg = heroDamage(stats, true) + 3;
          const res = applyDamageToEnemy(next.enemyHp, applyBracePenetration(dmg, next.enemyIntent, penetration + 1), next.enemyIntent);
          next.enemyHp = res.hp;
          total += res.dealt;
        }
        playerDealt = total;
        next.log.push(`${label} : ${total} dégâts cumulés.`);
        pendingFx = 'hit';
        break;
      }
      case 'gardien':
        guardianSkillGuard = true;
        next.heroGuarding = true;
        next.log.push(`${label} : quasi invulnérable ce tour.`);
        pendingFx = 'defend';
        break;
      case 'sage': {
        const heal = 16 + (stats.skillModifiers?.skillHealBonus ?? 0);
        const before = next.heroHp;
        next.heroHp = Math.min(next.heroHpMax, next.heroHp + heal);
        healFxAmount = next.heroHp - before;
        next.concentration = Math.min(CONCENTRATION_MAX, next.concentration + 2);
        next.log.push(`${label} : +${healFxAmount} PV et concentration.`);
        break;
      }
      case 'artisan': {
        const dmg = heroDamage(stats, true) + stats.forgeLevel + 6;
        const res = applyDamageToEnemy(
          next.enemyHp,
          applyBracePenetration(dmg, next.enemyIntent, penetration + 2),
          'normal',
        );
        next.enemyHp = res.hp;
        playerDealt = res.dealt;
        next.log.push(`${label} : ${res.dealt} dégâts (défense brisée).`);
        pendingFx = 'hit';
        break;
      }
      default:
        next.log.push(`${label} déclenché.`);
    }
  } else if (action === 'attack') {
    const dmg = heroDamage(stats, false);
    const res = applyDamageToEnemy(next.enemyHp, dmg, next.enemyIntent);
    next.enemyHp = res.hp;
    playerDealt = res.dealt;
    next.log.push(`Tu frappes pour ${res.dealt} dégâts.`);
    pendingFx = 'hit';
  } else if (action === 'defend') {
    next.heroGuarding = true;
    next.concentration = Math.min(CONCENTRATION_MAX, next.concentration + DEFEND_CONCENTRATION_GAIN);
    next.log.push(`Tu te mets en défense (+${DEFEND_CONCENTRATION_GAIN} concentration).`);
    pendingFx = 'defend';
  } else if (action === 'skill') {
    if (next.concentration < SKILL_CONCENTRATION_COST) {
      return { ...state, log: [...state.log, `Pas assez de concentration (${SKILL_CONCENTRATION_COST} requise).`] };
    }
    next.concentration -= SKILL_CONCENTRATION_COST;
    const label = skillLabel(stats.classId);
    switch (stats.classId) {
      case 'rodeur': {
        const dmg = applyBracePenetration(heroDamage(stats, true), next.enemyIntent, penetration);
        const res = applyDamageToEnemy(next.enemyHp, dmg, next.enemyIntent);
        next.enemyHp = res.hp;
        playerDealt = res.dealt;
        next.log.push(`${label} : ${res.dealt} dégâts précis.`);
        pendingFx = 'hit';
        break;
      }
      case 'gardien':
        next.heroGuarding = true;
        guardianSkillGuard = true;
        next.log.push(`${label} : tu encaisses bien moins ce tour.`);
        pendingFx = 'defend';
        break;
      case 'sage': {
        const heal = 8 + (stats.skillModifiers?.skillHealBonus ?? 0);
        const before = next.heroHp;
        next.heroHp = Math.min(next.heroHpMax, next.heroHp + heal);
        healFxAmount = next.heroHp - before;
        next.log.push(`${label} : +${healFxAmount} PV.`);
        break;
      }
      case 'artisan': {
        const dmg = applyBracePenetration(heroDamage(stats, true), next.enemyIntent, penetration);
        const res = applyDamageToEnemy(next.enemyHp, dmg, next.enemyIntent);
        next.enemyHp = res.hp;
        playerDealt = res.dealt;
        next.log.push(`${label} : ${res.dealt} dégâts (bonus forge).`);
        pendingFx = 'hit';
        break;
      }
      default:
        break;
    }
  }

  if (next.enemyHp <= 0) {
    next.outcome = 'victory';
    next.log.push(`${def.name} cède. Victoire !`);
    applyFxToSnapshot(
      next,
      buildCombatFxSequence({
        action,
        pendingFx,
        enemyDmg: 0,
        playerDamage: playerDealt,
        healAmount: healFxAmount,
        outcome: 'victory',
      }),
    );
    return next;
  }

  const resolvingIntent = next.enemyIntent;
  const skillDefense = stats.skillModifiers?.defenseBonus ?? 0;
  let enemyDmg = enemyDamage(
    def,
    resolvingIntent,
    next.heroGuarding || potionGuardThisTurn,
    guardianSkillGuard,
    stats.rempartsLevel ?? 0,
    (stats.equipmentDefense ?? 0) + skillDefense,
  );
  if (potionGuardThisTurn) {
    enemyDmg = Math.max(1, Math.floor(enemyDmg * 0.65));
  }
  if (
    action !== 'potion_heal' &&
    action !== 'potion_focus' &&
    action !== 'potion_guard' &&
    action !== 'ultimate'
  ) {
    next.ultimateGauge = Math.min(ULTIMATE_GAUGE_MAX, next.ultimateGauge + ultimateGain(action));
  }
  if (action === 'attack' && resolvingIntent === 'heavy') {
    enemyDmg += RECKLESS_HEAVY_BONUS;
    next.log.push("Tu ignores l'avertissement : la frappe est encore plus violente.");
  } else if (action === 'attack' && resolvingIntent === 'brace') {
    enemyDmg += RECKLESS_BRACE_BONUS;
    next.log.push("L'ennemi exploite ta précipitation.");
  }
  if (resolvingIntent === 'brace') {
    next.log.push(`${def.name} se prépare et observe ton prochain coup.`);
  }

  if (enemyDmg > 0) {
    const intentWord =
      resolvingIntent === 'heavy' ? 'frappe lourde' : resolvingIntent === 'brace' ? 'morsure' : 'attaque';
    next.heroHp = Math.max(0, next.heroHp - enemyDmg);
    next.log.push(`${def.name} — ${intentWord} : ${enemyDmg} dégâts.`);
    if (pendingFx === 'defend' && enemyDmg < def.heavyDamage) {
      next.log.push('La défense a absorbé une partie des dégâts.');
    }
  }

  if (next.heroHp <= 0) {
    next.outcome = 'defeat';
    next.log.push('Tu tombes. Le bastion résiste encore…');
    applyFxToSnapshot(
      next,
      buildCombatFxSequence({
        action,
        pendingFx,
        enemyDmg,
        playerDamage: playerDealt,
        healAmount: healFxAmount,
        outcome: 'defeat',
      }),
    );
    return next;
  }

  next.turnNumber += 1;
  if (shouldEnterBossPhase(next)) {
    const shifted = enterBossPhaseAtTurnEnd(next);
    next.enemyPhase = shifted.enemyPhase;
    next.enemyIntentIndex = shifted.enemyIntentIndex;
    next.enemyIntent = shifted.enemyIntent;
    next.log = shifted.log;
  } else {
    const advanced = advanceIntent(next);
    next.enemyIntent = advanced.intent;
    next.enemyIntentIndex = advanced.index;
  }
  next.log.push(`Prochaine intention : ${intentLabel(next.enemyIntent)}.`);

  applyFxToSnapshot(
    next,
    buildCombatFxSequence({
      action,
      pendingFx,
      enemyDmg,
      playerDamage: playerDealt,
      healAmount: healFxAmount,
    }),
  );

  return next;
}

export function maxCombatTurnsEstimate(enemyId: EnemyId = THORN_GUARDIAN_ID): number {
  const def = enemyDef(enemyId);
  const dps = HERO_BASE_DAMAGE;
  return Math.ceil(def.baseHp / dps) + def.intentPattern.length + 2;
}

export function previewForgeDamageBonus(forgeLevel: number): number {
  return HERO_BASE_DAMAGE + forgeLevel;
}

export function enemyDisplayName(enemyId: EnemyId): string {
  return enemyDef(enemyId).name;
}