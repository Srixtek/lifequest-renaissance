---
cursor:
  subagentId: "bc-3167d1d0-5e01-5755-937e-b84ab881ca54"
---

# V1-07C — The Hundred Trials of Eloria

| Élément | Valeur |
|---------|--------|
| **Base** | `v1/07b-forge-and-equipment` @ `fbdcf6fa` |
| **Branche** | `v1/07c-eloria-campaign` |
| **Compare** | https://github.com/Srixtek/lifequest-renaissance/compare/v1/07b-forge-and-equipment...v1/07c-eloria-campaign |
| **Tests** | **744** pass, **1** skip · `typecheck` OK · `expo export --platform android` OK |
| **Migration** | **031** (`kingdom_campaign` jusqu’à 100 paliers) |

## 100 paliers (liste synthétique)

| Région | Paliers | Boss (palier) | Préfixe ennemis |
|--------|---------|---------------|-----------------|
| La Forêt des Brumes (legacy) | 1–10 | Souverain des Brumes (10) | `forest_*` |
| Les Dunes de Sable | 11–20 | Souverain des Dunes (20) | `dune_*` |
| Le Marais de Jade | 21–30 | Souverain du Marais (30) | `jade_*` |
| Les Falaises du Vent | 31–40 | Souverain des Falaises (40) | `wind_*` |
| Les Ruines d’Azur | 41–50 | Souverain des Ruines (50) | `azur_*` |
| La Gorge de Cendre | 51–60 | Souverain de la Cendre (60) | `ember_*` |
| Le Lac Gelé | 61–70 | Souverain des Glaces (70) | `frost_*` |
| Le Canyon d’Obsidienne | 71–80 | Souverain de l’Obsidienne (80) | `obs_*` |
| La Vallée des Échos | 81–90 | Souverain des Échos (90) | `echo_*` |
| La Citadelle d’Eloria | 91–100 | Archonte d’Eloria (100) | `cita_*` |

Source : `src/data/content/eloriaHundredTrials.ts` + `eloriaCampaign.ts` (10 premiers paliers inchangés).

## Matrice boss (10)

| Palier | Id ennemi | Seuil phase (hpRatio) |
|--------|-----------|------------------------|
| 10 | `forest_mist_sovereign` | 0,45 |
| 20 | `dune_sovereign` | 0,50 |
| 30 | `jade_sovereign` | 0,42 |
| 40 | `wind_sovereign` | 0,48 |
| 50 | `azur_sovereign` | 0,40 |
| 60 | `ember_sovereign` | 0,46 |
| 70 | `frost_sovereign` | 0,44 |
| 80 | `obs_sovereign` | 0,41 |
| 90 | `echo_sovereign` | 0,38 |
| 100 | `cita_sovereign` | 0,38 |

Chaque boss a un `intentPattern` de phase 2 distinct.

## Recettes forge conditionnées (campagne)

| Id | Palier min. |
|----|-------------|
| `eq_arc_brume` | 15 |
| `eq_manteau_brume` | 20 |
| `eq_masse_forge` | 25 |
| `eq_plastron_entrainement` | 30 |
| `eq_breloque_or` | 35 |
| `eq_gantelet_forge` | 45 |
| `eq_lance_citadelle` | 50 |
| `eq_rune_entrainement` | 55 |
| `eq_sceau_eloria` | 80 |

## Simulations équilibre

| Scénario | Résultat test |
|----------|---------------|
| Boss forêt (10), sage, forge 0 | Victoire |
| Boss région (50), rodeur, forge 1 | Combat > 24 tours, logs OK |
| 10 phases boss | ≥ 8 seuils `hpRatio` distincts |
| Campagne | Pas d’or à la victoire (inchangé V1-06A) |

## Correctifs économie / intégrité (Lot A)

- `legacyWeeklyShare` redevenu interne — couvert par `compensateAndReleaseEvidence` (test hebdo legacy payé).
- Craft forge : rollback transaction si éclats manquants après or.
- `forged_equipment` dans `WIPE_ORDER` sauvegarde.
- Toasts globaux clôture volontaire vape / pornographie (`notifyChronoGoldClaim`).

## Migration 031

Reconstruction `kingdom_campaign` : `highest_unlocked` 1–100. Progression existante conservée (INSERT SELECT).

## Checklist manuelle

1. Aventure → Forêt → « Les Cent Épreuves » : 10 régions, paliers 1–100.
2. Vaincre palier 1 → débloque 2 ; région 2 verrouillée avant palier 11.
3. Combat : intention ennemie + badge « Phase boss » sous 50 % PV boss.
4. Forge : `Arc des brumes` refusé avant palier 15 ; OK après progression.
5. Vape/Porn → Terminer (volontaire) → toast global en haut (même sans or).
6. Sauvegarde export/import : `forged_equipment` + `kingdom_campaign` > 10.
7. Victoire palier 10 → emblème forêt ; palier 100 → sceau citadelle (unique).

## Limites

- Pas de sprites dédiés par région (noms + art générique).
- Boss finaux tardifs non simulés victoire sans équipement fort (progression + forge attendue).
- Pas V1-08, pas APK.