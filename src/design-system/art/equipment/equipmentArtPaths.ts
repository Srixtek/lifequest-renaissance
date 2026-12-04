/** Silhouettes SVG paramétriques par emplacement — art original CC0 (LifeQuest Renaissance). */

import type { ForgeEquipSlot, ForgeRarity } from '../../../data/content/forgeEquipmentCatalog';

export type EquipmentArtAccent = {
  primary: string;
  secondary: string;
  gem?: string;
};

export const RARITY_ACCENTS: Record<ForgeRarity, EquipmentArtAccent> = {
  common: { primary: '#7A6E5E', secondary: '#4F4A42' },
  uncommon: { primary: '#4A8A6A', secondary: '#2E5A48', gem: '#7EC8A8' },
  rare: { primary: '#B8922E', secondary: '#6B5018', gem: '#E8D090' },
};

export function slotArtKind(slot: ForgeEquipSlot): 'blade' | 'armor' | 'charm' | 'helm' | 'boot' {
  if (slot === 'hand') return 'blade';
  if (slot === 'body') return 'armor';
  if (slot === 'trinket') return 'charm';
  if (slot === 'head') return 'helm';
  return 'boot';
}

import { EQUIPMENT_CATALOG_ART_MAP } from './equipmentCatalogArtMap';

/** Variante silhouette — mapping explicite R3, repli hash si id inconnu. */
export function catalogArtVariant(catalogId: string, kind: ReturnType<typeof slotArtKind>): number {
  const mapped = EQUIPMENT_CATALOG_ART_MAP[catalogId];
  if (mapped) return mapped.variant;
  let h = 0;
  for (let i = 0; i < catalogId.length; i += 1) h = (h * 31 + catalogId.charCodeAt(i)) >>> 0;
  const mod = kind === 'blade' ? 5 : kind === 'armor' ? 5 : kind === 'charm' ? 5 : kind === 'helm' ? 8 : 8;
  return h % mod;
}