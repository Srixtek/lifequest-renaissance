---
cursor:
  subagentId: "bc-cd1b21ba-b2d7-5119-92e5-171db677bf55"
---

# V1-07B — The Forge of Eloria (rapport)

| Élément | Valeur |
|---------|--------|
| **Base** | `v1/07a-kingdom-foundations` @ `a6f5364` |
| **Branche** | `v1/07b-forge-and-equipment` |
| **Compare** | https://github.com/Srixtek/lifequest-renaissance/compare/v1/07a-kingdom-foundations...v1/07b-forge-and-equipment |
| **Tests** | **733** pass, **1** skip · `typecheck` OK · `expo export --platform android` OK |
| **Migration** | **030** (`forged_equipment`, `combat_stats_json`) |

## Catalogue équipement (15 pièces)

| Slot | IDs (×5) | Rareté mix |
|------|----------|------------|
| Arme (`hand`) | `eq_dague_rustique` … `eq_lance_citadelle` | common → rare |
| Armure (`body`) | `eq_tunique_voyage` … `eq_gantelet_forge` | common → rare |
| Charme (`trinket`) | `eq_amulette_souffle` … `eq_sceau_eloria` | common → rare |

Source : `src/data/content/forgeEquipmentCatalog.ts`

## Matrice amélioration (+1 / +2 / +3)

- Niveaux **0 → 3** sur chaque pièce permanente (`forged_equipment.upgrade_level`).
- Coûts or par rareté (ex. common : 5/8/12 ; rare : 15–18 / 25–30 / 38–45).
- Stats : multiplicateur **1 + 0,5 × niveau** sur les stats de base (voir `effectiveForgeStats`).

## Simulations économiques

| Scénario | Comportement attendu |
|----------|----------------------|
| Craft unique | Or + éclats débités une fois ; 2ᵉ craft → `owned` |
| Upgrade idempotent | Clés `forge:upgrade:{id}:+N` |
| Pas de revente | Aucun endpoint « vendre » ; or via quêtes uniquement |
| Forge bâtiment vs arme | `forgeLevel` bâtiment ≠ bonus arme ; artisan skill n’empile pas l’arme |
| Combat en cours | `combat_stats_json` figé au `startCombat` / campagne |

## Correctifs services (§13)

| Service | Changement |
|---------|------------|
| `economyCompensationService` | `legacyWeeklyShare` exporté pour tests |
| `realActionRewardService` | Inchangé (×2 sous cap déjà couvert 06L-R) |
| `alcoholAbstinenceService` | Voluntary close → `notifyChronoGoldClaim` (toast global) |

## Migration / persistance

- **030** : table `forged_equipment` ; colonne `kingdom_combat.combat_stats_json`.
- Backup : `forged_equipment` ajouté à `backupService.TABLES`.
- Compatible 028/029 : migrations additives, FK préservées.

## Fichiers principaux

| Fichier | Rôle |
|---------|------|
| `src/data/content/forgeEquipmentCatalog.ts` | Catalogue 15 + recettes |
| `src/data/db/migrations/030_forge_equipment.ts` | Mig 030 |
| `src/domain/services/forgeEquipmentService.ts` | Craft / upgrade / équipement |
| `src/domain/combat/heroCombatStats.ts` | Agrégat stats + snapshot |
| `src/domain/combat/combatEngine.ts` | PV/dégâts équipement |
| `src/domain/services/kingdomService.ts` | Snapshot combat, pas de recompute |
| `src/design-system/ForgeEquipmentPanel.tsx` | UI forge (filtres, confirmation) |
| `app/(tabs)/character.tsx` | Grille équipement / équiper |
| `src/design-system/KingdomScene.tsx` + `BastionSceneArt` | Niveaux 4 bâtiments visuels |
| `src/tests/v1-07bForgeEquipment.test.ts` | Suite V1-07B |

## Checklist manuelle

1. Royaume → Forge → filtrer Armes/Armures/Charmes → forger `Dague rouillée` (8 or) avec confirmation.
2. Héros → équiper la dague → lancer combat arène → vérifier PV/dégâts cohérents.
3. Pendant combat, améliorer bâtiment forge au bastion → dégâts **inchangés** jusqu’au combat suivant.
4. Améliorer équipement +1/+2/+3 → stats Héros mises à jour ; pas de revente.
5. Bastion : toucher zone centrale → 4 bâtiments ; scène : labels Bastion niv. / forge allumée.
6. Abstinence alcool → Terminer → toast global en haut (même sans or immédiat).
7. Export / import sauvegarde → `forged_equipment` conservé.

## Limites

- Pas de sprites distincts par pièce (texte + stats).
- Trophées / objets narration legacy (`ITEMS`) séparés du catalogue forge.
- Prérequis bâtiments : seulement forge + bastion (pas remparts/training pour craft).
- V1-07C : hors scope.