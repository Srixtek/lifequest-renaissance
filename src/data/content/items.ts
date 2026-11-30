export interface ItemDef {
  id: string;
  name: string;
  description: string;
  slot: 'hand' | 'body' | 'trinket' | null;
  usefulEffect: string | null;
}

export const ITEMS: Record<string, ItemDef> = {
  lantern: {
    id: 'lantern',
    name: 'Lanterne d\'Eloria',
    description: 'Une flamme douce qui révèle les sentiers brumeux.',
    slot: 'hand',
    usefulEffect: 'reveal_mist_path',
  },
  camp_kit: {
    id: 'camp_kit',
    name: 'Kit de campement',
    description: 'Toile, corde et pierre à feu pour améliorer le camp.',
    slot: null,
    usefulEffect: 'camp_upgrade',
  },
  herb_pouch: {
    id: 'herb_pouch',
    name: 'Sacoche d\'herbes',
    description: 'Herbes calmantes pour les pauses respiration.',
    slot: 'trinket',
    usefulEffect: null,
  },
  bastion_victory_banner: {
    id: 'bastion_victory_banner',
    name: 'Bannière du Premier Bastion',
    description: 'Trophée remporté en repoussant le Gardien des Ronces.',
    slot: null,
    usefulEffect: null,
  },
  forest_mist_emblem: {
    id: 'forest_mist_emblem',
    name: 'Emblème de la Forêt des Brumes',
    description: 'Trophée du Souverain des Brumes — campagne d\'Eloria.',
    slot: null,
    usefulEffect: null,
  },
  dune_sovereign_trophy: {
    id: 'dune_sovereign_trophy',
    name: 'Trophée du Souverain des Dunes',
    description: 'Récompense des Cent Épreuves — région des dunes.',
    slot: null,
    usefulEffect: null,
  },
  jade_sovereign_trophy: {
    id: 'jade_sovereign_trophy',
    name: 'Trophée du Souverain du Marais',
    description: 'Récompense des Cent Épreuves — marais de jade.',
    slot: null,
    usefulEffect: null,
  },
  wind_sovereign_trophy: {
    id: 'wind_sovereign_trophy',
    name: 'Trophée du Souverain des Falaises',
    description: 'Récompense des Cent Épreuves — falaises du vent.',
    slot: null,
    usefulEffect: null,
  },
  azur_sovereign_trophy: {
    id: 'azur_sovereign_trophy',
    name: 'Trophée du Souverain des Ruines',
    description: 'Récompense des Cent Épreuves — ruines d’Azur.',
    slot: null,
    usefulEffect: null,
  },
  ember_sovereign_trophy: {
    id: 'ember_sovereign_trophy',
    name: 'Trophée du Souverain de la Cendre',
    description: 'Récompense des Cent Épreuves — gorge de cendre.',
    slot: null,
    usefulEffect: null,
  },
  frost_sovereign_trophy: {
    id: 'frost_sovereign_trophy',
    name: 'Trophée du Souverain des Glaces',
    description: 'Récompense des Cent Épreuves — lac gelé.',
    slot: null,
    usefulEffect: null,
  },
  obs_sovereign_trophy: {
    id: 'obs_sovereign_trophy',
    name: 'Trophée du Souverain de l’Obsidienne',
    description: 'Récompense des Cent Épreuves — canyon d’obsidienne.',
    slot: null,
    usefulEffect: null,
  },
  echo_sovereign_trophy: {
    id: 'echo_sovereign_trophy',
    name: 'Trophée du Souverain des Échos',
    description: 'Récompense des Cent Épreuves — vallée des échos.',
    slot: null,
    usefulEffect: null,
  },
  eloria_citadel_sigil: {
    id: 'eloria_citadel_sigil',
    name: 'Sceau de la Citadelle d’Eloria',
    description: 'Trophée ultime — victoire sur l’Archonte aux Cent Épreuves.',
    slot: null,
    usefulEffect: null,
  },
  potion_heal: {
    id: 'potion_heal',
    name: 'Potion de soin',
    description: 'Consommable de combat — restaure des PV.',
    slot: null,
    usefulEffect: 'combat_potion',
  },
  potion_focus: {
    id: 'potion_focus',
    name: 'Élixir de concentration',
    description: 'Consommable de combat — regagne de la concentration.',
    slot: null,
    usefulEffect: 'combat_potion',
  },
  potion_guard: {
    id: 'potion_guard',
    name: 'Tincture de protection',
    description: 'Consommable de combat — réduit les dégâts ce tour.',
    slot: null,
    usefulEffect: 'combat_potion',
  },
};

export const STARTER_ITEM_ID = 'lantern';
