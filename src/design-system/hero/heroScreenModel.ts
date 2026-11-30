import {
  EQUIP_SLOT_LABELS,
  effectiveForgeStats,
  FORGE_EQUIPMENT_BY_ID,
  type ForgeEquipSlot,
} from '../../data/content/forgeEquipmentCatalog';
import type { ForgedEquipmentRow } from '../../data/db/repositories/forgeEquipmentRepo';
import type { EquipmentSlot } from '../../domain/models/types';
import { sumEquipmentStats, resolveHeroCombatStats } from '../../domain/combat/heroCombatStats';
import type { KingdomCombatBonuses } from '../../data/content/kingdomBuildings';
import type { ClassId } from '../../domain/models/types';
import { REGIONAL_TROPHY_ITEM_IDS } from '../../data/content/eloriaCampaign';

export const HERO_TABS = ['personnage', 'inventaire', 'competences'] as const;
export type HeroTab = (typeof HERO_TABS)[number];

export const HERO_TAB_LABELS: Record<HeroTab, string> = {
  personnage: 'Personnage',
  inventaire: 'Inventaire',
  competences: 'Compétences',
};

export const PAPER_DOLL_SLOTS: ForgeEquipSlot[] = ['head', 'hand', 'body', 'trinket', 'feet'];

export function slotLabel(slot: string): string {
  return EQUIP_SLOT_LABELS[slot as ForgeEquipSlot] ?? slot;
}

export function buildLiveHeroStats(
  equipped: Array<{ catalogId: string; upgradeLevel: number }>,
  bonuses: KingdomCombatBonuses,
  classId: ClassId,
) {
  const totals = sumEquipmentStats(equipped);
  return resolveHeroCombatStats(bonuses, totals, classId);
}

export function formatStatLine(stats: ReturnType<typeof resolveHeroCombatStats>): string {
  const parts: string[] = [];
  const dmg = stats.baseDamage + (stats.equipmentAttack ?? 0);
  parts.push(`${dmg} dégâts`);
  parts.push(`${4 + (stats.equipmentHp ?? 0) + (stats.bastionHpBonus ?? 0)} PV combat`);
  if (stats.equipmentDefense) parts.push(`${stats.equipmentDefense} déf.`);
  if (stats.equipmentConcentration) parts.push(`${stats.equipmentConcentration} conc.`);
  return parts.join(' · ');
}

export function mergeSlotView(
  slots: EquipmentSlot[],
  forged: ForgedEquipmentRow[],
): Record<ForgeEquipSlot, { itemId: string | null; row: ForgedEquipmentRow | null; stats: string }> {
  const forgedMap = new Map(forged.map((f) => [f.catalogId, f]));
  const out = {} as Record<ForgeEquipSlot, { itemId: string | null; row: ForgedEquipmentRow | null; stats: string }>;
  for (const s of PAPER_DOLL_SLOTS) {
    const eq = slots.find((x) => x.slot === s);
    const itemId = eq?.itemId ?? null;
    const row = itemId ? forgedMap.get(itemId) ?? null : null;
    let stats = '';
    if (itemId && FORGE_EQUIPMENT_BY_ID[itemId] && row) {
      const st = effectiveForgeStats(FORGE_EQUIPMENT_BY_ID[itemId], row.upgradeLevel);
      stats = [
        st.attack ? `+${st.attack} att` : null,
        st.hp ? `+${st.hp} PV` : null,
        st.defense ? `+${st.defense} déf` : null,
        st.concentration ? `+${st.concentration} conc` : null,
      ]
        .filter(Boolean)
        .join(' · ');
    }
    out[s] = { itemId, row, stats };
  }
  return out;
}

export const TROPHY_ITEM_IDS = ['bastion_victory_banner', ...REGIONAL_TROPHY_ITEM_IDS] as const;