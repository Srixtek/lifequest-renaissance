/**
 * Mapping explicite 31 IDs catalogue → variante silhouette (V1-10H-R3).
 * Pas de hash aléatoire : chaque id a une forme reconnaissable stable.
 */
import { FORGE_EQUIPMENT } from '../../../data/content/forgeEquipmentCatalog';

export type EquipmentArtMapping = {
  variant: number;
  family: string;
};

/** variant : index dans SlotSilhouette (blade 0–4, armor 0–4, charm 0–4, helm 0–7, boot 0–7) */
export const EQUIPMENT_CATALOG_ART_MAP: Record<string, EquipmentArtMapping> = {
  eq_dague_rustique: { variant: 0, family: 'dague courte' },
  eq_epee_bastion: { variant: 1, family: 'épée longue' },
  eq_arc_brume: { variant: 2, family: 'arc courbé' },
  eq_masse_forge: { variant: 3, family: 'masse lourde' },
  eq_lance_citadelle: { variant: 4, family: 'lance' },
  eq_tunique_voyage: { variant: 0, family: 'tunique' },
  eq_cuirasse_rempart: { variant: 1, family: 'cuirasse' },
  eq_manteau_brume: { variant: 2, family: 'manteau' },
  eq_plastron_entrainement: { variant: 3, family: 'plastron' },
  eq_gantelet_forge: { variant: 4, family: 'gantelet' },
  eq_amulette_souffle: { variant: 0, family: 'amulette' },
  eq_talisman_bastion: { variant: 1, family: 'talisman' },
  eq_breloque_or: { variant: 2, family: 'breloque' },
  eq_rune_entrainement: { variant: 3, family: 'rune' },
  eq_sceau_eloria: { variant: 4, family: 'sceau' },
  eq_capuche_voyage: { variant: 0, family: 'capuche' },
  eq_bandeau_sage: { variant: 1, family: 'bandeau' },
  eq_chaperon_rodeur: { variant: 2, family: 'chaperon' },
  eq_heaume_bastion: { variant: 3, family: 'heaume' },
  eq_casque_forge: { variant: 4, family: 'casque' },
  eq_couronne_brume: { variant: 5, family: 'couronne' },
  eq_visor_citadelle: { variant: 6, family: 'visière' },
  eq_diademe_eloria: { variant: 7, family: 'diadème' },
  eq_bottes_voyage: { variant: 0, family: 'bottes' },
  eq_souliers_brume: { variant: 1, family: 'souliers' },
  eq_greves_rempart: { variant: 2, family: 'grèves' },
  eq_mocassins_rodeur: { variant: 3, family: 'mocassins' },
  eq_sandales_sage: { variant: 4, family: 'sandales' },
  eq_bottes_forge: { variant: 5, family: 'bottes forge' },
  eq_sabots_citadelle: { variant: 6, family: 'sabots' },
  eq_ecailles_eloria: { variant: 7, family: 'bottes écailles' },
};

export function assertEquipmentArtMapComplete(): void {
  const ids = FORGE_EQUIPMENT.map((d) => d.id);
  for (const id of ids) {
    if (!EQUIPMENT_CATALOG_ART_MAP[id]) {
      throw new Error(`EQUIPMENT_CATALOG_ART_MAP incomplet : ${id}`);
    }
  }
}