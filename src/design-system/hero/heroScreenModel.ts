import {
  EQUIP_SLOT_LABELS,
  effectiveForgeStats,
  FORGE_EQUIPMENT_BY_ID,
  type ForgeEquipSlot,
} from '../../data/content/forgeEquipmentCatalog';
import type { ForgedEquipmentRow } from '../../data/db/repositories/forgeEquipmentRepo';
import type { EquipmentSlot } from '../../domain/models/types';
import { sumEquipmentStats, resolveHeroCombatStats } from '../../domain/combat/heroCombatStats';
import { HERO_BASE_HP } from '../../data/content/kingdom';
import type { SkillNodeEffect } from '../../data/content/heroSkillTree';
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

/** Libellés courts paper doll (V1-10H-R4). */
export function paperDollSlotLabel(slot: ForgeEquipSlot): string {
  switch (slot) {
    case 'head':
      return 'Casque';
    case 'hand':
      return 'Arme';
    case 'trinket':
      return 'Talisman';
    case 'body':
      return 'Armure';
    case 'feet':
      return 'Bottes';
    default:
      return slotLabel(slot);
  }
}

export function buildLiveHeroStats(
  equipped: Array<{ catalogId: string; upgradeLevel: number }>,
  bonuses: KingdomCombatBonuses,
  classId: ClassId,
  skillModifiers?: SkillNodeEffect,
) {
  const totals = sumEquipmentStats(equipped);
  return resolveHeroCombatStats(bonuses, totals, classId, skillModifiers);
}

/** Aligné sur `heroDamage(stats, false)` et PV max du moteur de combat. */
export function previewHeroDamage(stats: ReturnType<typeof resolveHeroCombatStats>): number {
  const mod = stats.skillModifiers;
  return (
    stats.baseDamage +
    stats.forgeLevel +
    (stats.equipmentAttack ?? 0) +
    (mod?.attackBonus ?? 0)
  );
}

export function previewHeroHpMax(stats: ReturnType<typeof resolveHeroCombatStats>): number {
  const skillHp = stats.skillModifiers?.hpBonus ?? 0;
  return HERO_BASE_HP + (stats.bastionHpBonus ?? 0) + (stats.equipmentHp ?? 0) + skillHp;
}

export function formatStatLine(stats: ReturnType<typeof resolveHeroCombatStats>): string {
  const parts: string[] = [];
  parts.push(`${previewHeroDamage(stats)} dégâts`);
  parts.push(`${previewHeroHpMax(stats)} PV combat`);
  const def = (stats.equipmentDefense ?? 0) + (stats.skillModifiers?.defenseBonus ?? 0);
  if (def) parts.push(`${def} déf.`);
  const conc =
    (stats.equipmentConcentration ?? 0) + (stats.skillModifiers?.concentrationBonus ?? 0);
  if (conc) parts.push(`${conc} conc.`);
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