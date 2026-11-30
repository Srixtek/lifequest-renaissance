# Rapport mission V1-09C — UX POLISH & COMPLETION

| Élément | Valeur |
|---------|--------|
| **Branche** | `v1/09c-ux-polish` |
| **Base PR** | `v1/09b-ux-overhaul` |
| **HEAD** | `f195d6e` |
| **Migration** | **034** (inchangée) |
| **Tests** | **827** pass · **1** skip · +12 `v1-09cUxPolish` |
| **Gates** | `npm run typecheck` OK · `jest --runInBand` OK · `npx expo export --platform android` OK |
| **APK** | Non construit (contrainte mission) |
| **Captures** | Non réalisées sur appareil (limite VM) |

## Tableau des lots

| Lot | Statut | Contenu principal |
|-----|--------|-------------------|
| A | Fait | Grille adaptative (`adaptiveGrid`), potions + filtres inventaire, `DetailSheet` scroll/actions, vente figée (`sellFrozen`), retrait cycleId sous-titre, paper doll tap→fiche, arbre avec arêtes SVG |
| B | Fait | `CampChronoSummaries` tick `setInterval` + `safeElapsedSec`, deep link `habitCategory`, accueil chrono compact |
| C | Fait | Routes `bastion` / `forge` / `training` / `arena`, `ForgeEquipmentPanel` grille `ItemTile` + fiches |
| D | Fait | `adventure.tsx` sans `CombatPanel` (lien `/kingdom/combat`), région via `campaignRegion` + étape active |
| E | Fait | Barres bilan null vs 0, records `BilanRecordGrid` 3 colonnes compacts |
| F | Fait | `v1-09cUxPolish.test.tsx`, gates CI, ce rapport |

## Fichiers touchés (principaux)

- **App** : `adventure.tsx`, `character.tsx`, `goals.tsx`, `_layout.tsx`, `kingdom/*`
- **Design** : `HeroInventairePanel`, `HeroPaperDoll`, `HeroSkillTreeGrid`, `CampChronoSummaries`, `ForgeEquipmentPanel`, `EloriaCampaignPanel`, `BilanCharts`, `BilanRecordGrid`, `DetailSheet`, `ux/adaptiveGrid.ts`, `kingdom/useKingdomScreen.ts`
- **Domaine** : `rules/campaignRegion.ts`
- **Tests** : `v1-09cUxPolish.test.tsx`, `adventureArenaCampaignUi.test.tsx`

## Checklist test manuel

1. **Héros — Inventaire** : filtres Tout/Potions/Favoris/slots ; grille 3–5 colonnes selon largeur ; potions en tuiles ; fiche sans cycle ; vente en 2 taps montant figé.
2. **Héros — Personnage** : tap slot équipé → fiche Retirer/Changer ; long press inutile.
3. **Héros — Compétences** : lignes dorées entre nœuds prérequis.
4. **Accueil** : chronos défilent chaque seconde sans quitter l’écran ; tap carte → catégorie Quêtes (vape/alcool/personnel).
5. **Quêtes** : onglets Habitudes|Missions inchangés ; deep link `habitCategory`.
6. **Royaume** : grille → sous-pages bastion/forge/training/arena/campagne ; pas de combat empilé sur l’onglet.
7. **Forge** : onglets Équipements/Potions, tuiles, fiches forger/brasser.
8. **Combat** : unique sur `/kingdom/combat` ; décor région = étape en cours.
9. **Bilan** : jour null = trait creux ; jour 0 = barre basse grise.

## Limites connues

- Pas de captures multi-largeurs sur device physique.
- Confirmation potion forge en un tap (pas double confirm — identique métier 09B craft idempotent).
- PR non mergée ; pas de V1-10.