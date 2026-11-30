# Rapport mission V1-09B — UX OVERHAUL

| Élément | Valeur |
|---------|--------|
| **Branche** | `v1/09b-ux-overhaul` |
| **Base PR** | `v1/09a-clean-and-playable` |
| **HEAD** | `d593425` (série 298acf9 · 0f17a68 · a5b6eb2 · 90c8349 · d593425) |
| **Migration** | **034** (inchangée) |
| **Tests** | **815** pass · **1** skip (`vapeTrackerUi`) · +10 `v1-09bUxOverhaul` |
| **Gates** | `npm run typecheck` OK · `jest --runInBand` OK · `npx expo export --platform android` OK |
| **APK** | Non construit (contrainte mission) |
| **Captures** | Non réalisées sur appareil (limite VM) — validation par tests RTL + export |

## Tableau des lots

| Lot | Priorité | Statut | Contenu principal |
|-----|----------|--------|-------------------|
| A | P1 | Fait | Composants `src/design-system/ux/*` (header, ressources, tuile, sheet, toast, empty/error, 48dp) |
| B | P1 | Fait | Inventaire grille 4 col + `DetailSheet` ; filtre slot ; plus de « Mauvais slot » |
| C | P1 | Fait | Paper doll compact ; retrait via appui long ; stats + `ResourceBar` ; arbre 2×3 |
| D | P1 | Fait | `CampChronoSummaries` remplace `VapeTracker` sur accueil |
| E | P1 | Fait | Quêtes : onglets **Habitudes \| Missions** ; défis chrono repliables |
| F | P2 | Fait | Grille Bastion / Forge / Remparts / Entraînement ; campagne + arène séparées |
| G | P2 | Fait | Routes `app/kingdom/campaign.tsx` et `combat.tsx` |
| H | P2 | Partiel | `BilanLineChart` segments coupés aux null ; barres 0 vs null inchangées (déjà 09A) |
| I | P2 | Partiel | Forge : filtres chips conservés (grille dédiée non refaite — hors scope minimal) |
| J | — | Fait | Tests comportementaux + fichiers sources ; rapport |

## Fichiers modifiés / ajoutés

**App** : `camp.tsx`, `character.tsx`, `goals.tsx`, `adventure.tsx`, `_layout.tsx`, `kingdom/campaign.tsx`, `kingdom/combat.tsx`

**Design** : `ux/*`, `CampChronoSummaries.tsx`, `HeroInventairePanel.tsx`, `HeroPaperDoll.tsx`, `HeroPersonnagePanel.tsx`, `HeroCompetencesPanel.tsx`, `HeroSkillTreeGrid.tsx`, `KingdomZoneGrid.tsx`, `KingdomScene.tsx`, `DailyQuestsBlock.tsx`, `BilanCharts.tsx`, `bilanChartSegments.ts`

**Tests** : `v1-09bUxOverhaul.test.tsx`, `v1-09aCleanPlayable.test.ts`, `adventureArenaCampaignUi.test.tsx`, `simpleHabitActions.test.ts`

## Checklist test manuel

1. **Accueil** : habitudes vape/porn/alcool → cartes chrono résumé uniquement ; lien vers Quêtes ; pas de tracker vape complet.
2. **Quêtes** : bascule Habitudes / Missions ; missions quotidiennes uniquement sous Missions ; deep link `instanceId` → onglet Missions.
3. **Héros — Personnage** : barre or/éclats/XP ; slot vide → filtre inventaire ; appui long sur slot équipé → déséquipement.
4. **Héros — Inventaire** : grille carrée ; fiche basse (équiper, favori, protéger, vendre) ; aucun bouton « Mauvais slot » ; retour Android / changement d’onglet lève le filtre.
5. **Héros — Compétences** : grille 6 nœuds ; confirmation déblocage.
6. **Royaume** : 4 tuiles + bouton campagne + lien arène ; Remparts ouvre bastion sur bâtiment remparts.
7. **Campagne / Combat** : routes dédiées depuis le bouton campagne et après démarrage d’étape.
8. **Bilan** : période avec jour null → courbe interrompue (pas de trait entre les segments).
9. **Missions** : chargement sans courses concurrentes perceptibles ; erreur → Réessayer.

## Limites connues

- Écran Forge : pas de grille `ItemTile` identique à l’inventaire héros (comportement métier inchangé).
- Combat campagne reste aussi accessible depuis l’onglet Royaume (panneaux legacy) en parallèle des écrans dédiés.
- Pas de captures multi-largeurs 360/412 sur device physique.