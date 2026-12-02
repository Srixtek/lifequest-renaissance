/**
 * Registre typé des icônes Eloria — Lucide (ISC) + game-icons (CC BY 3.0) + Kenney (CC0).
 * Voir docs/graphic-assets-licenses.md et eloriaAssetRegistry.ts
 */
import type { LucideIcon } from 'lucide-react-native';
import {
  ArrowLeft,
  Grid3x3,
  Star,
  Swords,
  Shield,
  Sparkles,
  Footprints,
  HardHat,
} from 'lucide-react-native';
import type { GameIconAssetId } from './gameIconSvgData';

export type EloriaIconId =
  | 'nav_back'
  | 'filter_all'
  | 'filter_favorites'
  | 'filter_hand'
  | 'filter_body'
  | 'filter_trinket'
  | 'filter_head'
  | 'filter_feet'
  | 'zone_bastion'
  | 'zone_forge'
  | 'zone_remparts'
  | 'zone_training'
  | 'zone_campaign'
  | 'filter_potions';

type RegistryEntry =
  | { source: 'lucide'; icon: LucideIcon; credit?: string }
  | { source: 'game'; assetId: GameIconAssetId; credit: string };

export const ELORIA_ICON_REGISTRY: Record<EloriaIconId, RegistryEntry> = {
  nav_back: { source: 'lucide', icon: ArrowLeft, credit: 'Lucide ISC' },
  filter_all: { source: 'lucide', icon: Grid3x3, credit: 'Lucide ISC' },
  filter_favorites: { source: 'lucide', icon: Star, credit: 'Lucide ISC' },
  filter_hand: { source: 'lucide', icon: Swords, credit: 'Lucide ISC' },
  filter_body: { source: 'lucide', icon: Shield, credit: 'Lucide ISC' },
  filter_trinket: { source: 'lucide', icon: Sparkles, credit: 'Lucide ISC' },
  filter_head: { source: 'lucide', icon: HardHat, credit: 'Lucide ISC' },
  filter_feet: { source: 'lucide', icon: Footprints, credit: 'Lucide ISC' },
  zone_bastion: { source: 'game', assetId: 'castle', credit: 'game-icons — Delapouite' },
  zone_forge: { source: 'game', assetId: 'anvil', credit: 'game-icons — Lorc/Skoll' },
  zone_remparts: { source: 'game', assetId: 'crenulated_shield', credit: 'game-icons — Lorc' },
  zone_training: { source: 'game', assetId: 'crossed_swords', credit: 'game-icons — Lorc' },
  zone_campaign: { source: 'game', assetId: 'sword_in_stone', credit: 'game-icons — Lorc' },
  filter_potions: { source: 'game', assetId: 'potion_ball', credit: 'game-icons — Lorc' },
};