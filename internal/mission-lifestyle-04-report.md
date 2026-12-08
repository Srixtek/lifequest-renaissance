# LIFESTYLE 04 — Rapport

Miroir store : `/cursor/stores/bc-a1167d28-b363-45dd-81da-abe99d485f64/internal/mission-lifestyle-04-report.md`

## HEAD / PR

| | |
|--|--|
| Branche | `v1/lifestyle-04` (base `v1/lifestyle-03` @ `0b3dfa5`) |
| PR | Empilée sur **#89** |
| Release cible | `v0.2.0-lifestyle.4-qa` · versionCode **1110** |

## LOT 0 — Corrections

### 0A Moteur de succès
- Règles corrigées : `sport_sessions` (`status = 'active'`), `sport_distance` (km cumulés), `proches_calls` (hors annulés), `alcohol_zero_days` (`revoked_at IS NULL`), `ledger_positive` / `ledger_categories` (nets par preuve / catégorie).
- Progression réelle + libellés + catégories dans la grille ; vue « Prochains succès ».
- **Pas de révocation auto** des déblocages hérités d’anciennes règles (`LIFESTYLE_ACHIEVEMENT_RULE_FIXES_V4` documenté).

### 0B Reset
- Transaction exclusive si disponible + flag `lifestyle_reset_in_progress_v1` pendant le vidage.

### 0C Sauvegardes
- Tables Lifestyle **38–40** obligatoires à l’export si le schéma le requiert.
- Tables routines incluses dans `TABLES` / wipe / digest partiel.

### 0D Sync points
- Inchangé (post-commit `lifestylePointsUiSync`) ; points du jour sur Accueil.

## Livré (résumé)

| Lot | État |
|-----|------|
| A RPG | Redirect kingdom → Accueil si Lifestyle |
| B Accueil | Layout persisté + UI paramètres ; sections réordonnables ; actions rapides ; routines/points/succès/stats |
| C Routines | Migration 40, CRUD minimal, exécution du jour (étapes confirmation) |
| D Habitudes | Hérité L02/L03 (pas de refonte majeure) |
| E Objectifs | **Partiel** — écran missions inchangé |
| F Bilan | **Partiel** — onglets existants + succès avec progression |
| G Journal | **Partiel** — hérité L03 |
| H Succès | **62** entrées catalogue v2 |
| I Paramètres | Sections + personnalisation Accueil |
| J Perf | **Non audité** systématiquement |
| K Tests | `v1-lifestyle-04` (7 tests) + typecheck |
| L Release | CI `v1/lifestyle-04` → tag `v0.2.0-lifestyle.4-qa` |
| M Rapport | Ce fichier |

## Catalogue succès

- Version catalogue **2**, **62** succès, catégories affichées, pas de points attribués.

## Tests

```bash
npm run typecheck
JEST_LIFESTYLE_PRODUCT=1 npm test -- --ci --testPathPatterns=v1-lifestyle-04
```

## Checklist test manuel

1. Upgrade L03 → L04 : données, points, succès, chronos conservés.
2. Accueil : réordonner/masquer sections ; actions rapides ; routines du jour.
3. Créer routine → succès « Première routine ».
4. Bilan : progression succès + prochains succès.
5. Kingdom/combat : redirect Accueil en Lifestyle.
6. Export `.lqbackup` puis reset `REINITIALISER` → onboarding.
7. Paramètres : personnalisation Accueil persistée.

## Captures Android

Voir `media/lifestyle-04/` dans le store Project (post-build VM).

## Réserves

- Chronos Accueil : résumés (pas récupération points complète depuis chaque ligne).
- Routines : pas tous les types d’étapes liés aux trackers métier.
- Objectifs / journal / bilan : refontes brief non exhaustives.
- Upgrade device réel L03→L04 : à valider avec APK release.