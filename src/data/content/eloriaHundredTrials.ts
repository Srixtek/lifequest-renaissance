/**
 * Génération des 90 paliers régions 2–10 + 90 ennemis (région 1 = forêt legacy dans eloriaCampaign.ts).
 */
import type { BossPhaseShift, CampaignEnemyDef, CampaignStageDef } from './eloriaCampaign';
import { CAMPAIGN_BOSS_GOLD, CAMPAIGN_STAGE_GOLD } from './eloriaCampaign';

export const ELORIA_CAMPAIGN_MAX_STAGE = 100;

export interface EloriaRegionDef {
  id: string;
  name: string;
  /** index 1-based dans la campagne (1 = forêt) */
  regionIndex: number;
  stageNumberStart: number;
  prefix: string;
}

export const ELORIA_REGIONS: EloriaRegionDef[] = [
  { id: 'forest', name: 'La Forêt des Brumes', regionIndex: 1, stageNumberStart: 1, prefix: 'forest' },
  { id: 'dunes', name: 'Les Dunes de Sable', regionIndex: 2, stageNumberStart: 11, prefix: 'dune' },
  { id: 'jade', name: 'Le Marais de Jade', regionIndex: 3, stageNumberStart: 21, prefix: 'jade' },
  { id: 'wind', name: 'Les Falaises du Vent', regionIndex: 4, stageNumberStart: 31, prefix: 'wind' },
  { id: 'azur', name: 'Les Ruines d’Azur', regionIndex: 5, stageNumberStart: 41, prefix: 'azur' },
  { id: 'ember', name: 'La Gorge de Cendre', regionIndex: 6, stageNumberStart: 51, prefix: 'ember' },
  { id: 'frost', name: 'Le Lac Gelé', regionIndex: 7, stageNumberStart: 61, prefix: 'frost' },
  { id: 'obsidian', name: 'Le Canyon d’Obsidienne', regionIndex: 8, stageNumberStart: 71, prefix: 'obs' },
  { id: 'echo', name: 'La Vallée des Échos', regionIndex: 9, stageNumberStart: 81, prefix: 'echo' },
  { id: 'citadel', name: 'La Citadelle d’Eloria', regionIndex: 10, stageNumberStart: 91, prefix: 'cita' },
];

const MINION_PATTERNS: ReadonlyArray<ReadonlyArray<'normal' | 'heavy' | 'brace'>> = [
  ['normal', 'normal', 'heavy'],
  ['normal', 'brace', 'heavy', 'normal'],
  ['heavy', 'normal', 'normal', 'brace'],
  ['brace', 'brace', 'normal', 'heavy'],
  ['normal', 'heavy', 'normal', 'heavy'],
  ['normal', 'brace', 'heavy', 'brace'],
  ['heavy', 'normal', 'brace', 'heavy'],
  ['brace', 'normal', 'heavy', 'normal', 'heavy'],
  ['normal', 'heavy', 'brace', 'heavy', 'normal'],
];

const MINION_ARCHETYPES = ['attaquant classique', 'défensif', 'agressif', 'technique'] as const;

const MINION_NAMES: Record<string, string[]> = {
  dune: ['Rampant des dunes', 'Éclaireur salé', 'Mirage dansant', 'Garde du sable', 'Hurleur du désert', 'Serpent des dunes', 'Traqueur de chaleur', 'Veilleur d’oasis', 'Ancien du sable'],
  jade: ['Mousse du marais', 'Éclaireur vaseux', 'Feu follet vert', 'Garde de racines', 'Hurleur des eaux', 'Lieur de nénuphars', 'Traqueur des roseaux', 'Veilleur de brume', 'Ancienne roncière'],
  wind: ['Lézard des falaises', 'Éclaireur du vent', 'Rafale errante', 'Garde de l’escarpement', 'Hurleur du gouffre', 'Corbeau des pics', 'Traqueur du vide', 'Veilleur des courants', 'Ancien du roc'],
  azur: ['Esprit des ruines', 'Éclaireur azuré', 'Feu follet des arches', 'Garde de pierre', 'Hurleur des colonnes', 'Lieur de runes', 'Traqueur des ombres', 'Veilleur du portique', 'Ancien du temple'],
  ember: ['Braise rampante', 'Éclaireur des cendres', 'Braise folle', 'Garde de basalte', 'Hurleur du gouffre', 'Lieur de lave', 'Traqueur des braises', 'Veilleur du cratère', 'Ancien du volcan'],
  frost: ['Givre rampant', 'Éclaireur des glaces', 'Éclat gelé', 'Garde de glace', 'Hurleur du blizzard', 'Lieur de givre', 'Traqueur blanc', 'Veilleur du lac', 'Ancien des glaces'],
  obs: ['Éclat noir', 'Éclaireur d’obsidienne', 'Reflet tranchant', 'Garde du canyon', 'Hurleur des parois', 'Lieur de cristal', 'Traqueur sombre', 'Veilleur des fissures', 'Ancien du gouffre'],
  echo: ['Écho rampant', 'Éclaireur des vallées', 'Murmure errant', 'Garde des cavernes', 'Hurleur réverbéré', 'Lieur des échos', 'Traqueur sonore', 'Veilleur de l’amphithéâtre', 'Ancien des chants'],
  cita: ['Sentinelle rouillée', 'Éclaireur de la citadelle', 'Feu follet des remparts', 'Garde de pierre bleue', 'Hurleur des tours', 'Lieur des chaînes', 'Traqueur des cours', 'Veilleur du trône', 'Ancien des remparts'],
};

const BOSS_NAMES: Record<string, string> = {
  dune: 'Souverain des Dunes',
  jade: 'Souverain du Marais',
  wind: 'Souverain des Falaises',
  azur: 'Souverain des Ruines',
  ember: 'Souverain de la Cendre',
  frost: 'Souverain des Glaces',
  obs: 'Souverain de l’Obsidienne',
  echo: 'Souverain des Échos',
  cita: 'Archonte d’Eloria',
};

const STAGE_TITLES: Record<string, string[]> = {
  dune: ['Oasis voilée', 'Dune mouvante', 'Caravane perdue', 'Puits de sel', 'Vallée brûlante', 'Couloir de sable', 'Mirage royal', 'Crête aveugle', 'Antre des serpents', 'Trône de sable'],
  jade: ['Berceau des roseaux', 'Passerelle voûtée', 'Marais profond', 'Îlot flottant', 'Vallée vaseuse', 'Passage englouti', 'Sous-bois humide', 'Lisière empoisonnée', 'Antre des racines', 'Trône de jade'],
  wind: ['Corniche étroite', 'Passage du vent', 'Pic isolé', 'Passerelle suspendue', 'Creux des rafales', 'Faille du ciel', 'Escarpement noir', 'Plateau des aigles', 'Antre des courants', 'Trône des vents'],
  azur: ['Portique brisé', 'Cour intérieure', 'Escalier effondré', 'Crypte azurée', 'Salle des fresques', 'Colonnade voûtée', 'Puits de lumière', 'Chambre des sceaux', 'Antre des archées', 'Trône des ruines'],
  ember: ['Couloir de braises', 'Fumée dense', 'Pont de lave', 'Galerie ardente', 'Vallée du cratère', 'Faille rouge', 'Sous-sol incandescent', 'Repaire du magma', 'Antre du cœur', 'Trône de cendre'],
  frost: ['Rivage gelé', 'Chemin de glace', 'Caîne de blizzard', 'Clairière blanche', 'Vallée des glaces', 'Grotte gelée', 'Passage du givre', 'Lac sans fin', 'Antre polaire', 'Trône de givre'],
  obs: ['Entrée du canyon', 'Faille noire', 'Paroi tranchante', 'Gouffre silencieux', 'Passage étroit', 'Pont d’éclats', 'Creux obscur', 'Veine de verre', 'Antre du vide', 'Trône d’obsidienne'],
  echo: ['Amphithéâtre vide', 'Galerie résonnante', 'Pont des murmures', 'Salle des chœurs', 'Caverne profonde', 'Passage chantant', 'Vallée sonore', 'Creux des échos', 'Antre final', 'Trône des échos'],
  cita: ['Porte ouest', 'Cour des héros', 'Rempart intérieur', 'Forge royale', 'Bibliothèque close', 'Salle du conseil', 'Tour de veille', 'Donjon haut', 'Antichambre', 'Trône d’Eloria'],
};

const BOSS_PHASES: BossPhaseShift[] = [
  { hpRatio: 0.45, intentPattern: ['normal', 'heavy', 'brace', 'heavy'], announceLog: 'L’adversaire change de rythme — enchaînements lourds !' },
  { hpRatio: 0.5, intentPattern: ['heavy', 'brace', 'heavy', 'normal'], announceLog: 'Le boss se couvre puis riposte en rafale.' },
  { hpRatio: 0.42, intentPattern: ['brace', 'normal', 'heavy', 'heavy', 'brace'], announceLog: 'Stratégie défensive, puis assaut total.' },
  { hpRatio: 0.48, intentPattern: ['normal', 'heavy', 'normal', 'brace', 'heavy'], announceLog: 'Alternance imprévisible — adapte ta garde.' },
  { hpRatio: 0.4, intentPattern: ['heavy', 'heavy', 'brace', 'normal'], announceLog: 'Double frappe lourde annoncée !' },
  { hpRatio: 0.46, intentPattern: ['normal', 'brace', 'heavy', 'brace', 'heavy'], announceLog: 'Le rythme se serre — concentration requise.' },
  { hpRatio: 0.44, intentPattern: ['heavy', 'normal', 'brace', 'heavy', 'normal'], announceLog: 'Vagues d’assaut successives.' },
  { hpRatio: 0.41, intentPattern: ['brace', 'heavy', 'normal', 'heavy', 'brace'], announceLog: 'Le canyon résonne — le boss accélère.' },
  { hpRatio: 0.38, intentPattern: ['normal', 'heavy', 'heavy', 'brace', 'heavy'], announceLog: 'Dernière ligne — l’Archonte déchaîne sa furie !' },
];

function difficultyFor(stepInRegion: number): CampaignStageDef['difficulty'] {
  if (stepInRegion <= 2) return 'facile';
  if (stepInRegion <= 5) return 'normal';
  if (stepInRegion <= 8) return 'élevé';
  return 'boss';
}

function statScale(regionIndex: number, stepInRegion: number): { hp: number; norm: number; heavy: number } {
  const r = regionIndex;
  const s = stepInRegion;
  const hp = 18 + (r - 1) * 4 + s * 2;
  const norm = Math.min(8, 3 + Math.floor((r - 1) * 0.25) + Math.floor(s / 5));
  const heavy = Math.min(12, norm + 2 + Math.floor(r / 4));
  return { hp, norm, heavy };
}

export function generateExtendedCampaign(): {
  enemies: Record<string, CampaignEnemyDef>;
  stages: CampaignStageDef[];
} {
  const enemies: Record<string, CampaignEnemyDef> = {};
  const stages: CampaignStageDef[] = [];

  for (const region of ELORIA_REGIONS) {
    if (region.regionIndex === 1) continue;
    const names = MINION_NAMES[region.prefix]!;
    const titles = STAGE_TITLES[region.prefix]!;
    const bossName = BOSS_NAMES[region.prefix]!;
    const bossPhase = BOSS_PHASES[region.regionIndex - 2]!;

    for (let step = 1; step <= 10; step += 1) {
      const globalNum = region.stageNumberStart + step - 1;
      const isBoss = step === 10;
      const enemyId = isBoss ? `${region.prefix}_sovereign` : `${region.prefix}_foe_${String(step).padStart(2, '0')}`;
      const scale = statScale(region.regionIndex, step);
      const pattern = isBoss
        ? (['normal', 'heavy', 'brace', 'normal'] as const)
        : MINION_PATTERNS[(step - 1) % MINION_PATTERNS.length]!;
      const def: CampaignEnemyDef = {
        id: enemyId,
        name: isBoss ? bossName : names[step - 1]!,
        baseHp: isBoss ? Math.max(scale.hp + 4, 22) : scale.hp,
        normalDamage: scale.norm,
        heavyDamage: scale.heavy,
        intentPattern: pattern,
        ...(isBoss ? { bossPhaseShift: bossPhase } : {}),
      };
      enemies[enemyId] = def;

      stages.push({
        id: `eloria_${region.id}_${String(step).padStart(2, '0')}`,
        number: globalNum,
        name: isBoss ? titles[9]! : titles[step - 1]!,
        description: isBoss
          ? `${bossName} garde l’approche du palier ${globalNum}.`
          : `${names[step - 1]} bloque le passage.`,
        enemyId,
        archetype: isBoss ? 'boss' : MINION_ARCHETYPES[(step - 1) % MINION_ARCHETYPES.length]!,
        difficulty: isBoss ? 'boss' : difficultyFor(step),
        firstWinGold: isBoss ? CAMPAIGN_BOSS_GOLD : CAMPAIGN_STAGE_GOLD,
      });
    }
  }

  return { enemies, stages };
}

export function regionForStageNumber(n: number): EloriaRegionDef {
  const found = [...ELORIA_REGIONS].reverse().find((r) => n >= r.stageNumberStart);
  return found ?? ELORIA_REGIONS[0]!;
}