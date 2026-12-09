# LIFESTYLE 04-R4 — Rapport

| | |
|--|--|
| Branche | `v1/lifestyle-04-r4` |
| Base | `v1/lifestyle-04-r3` @ `713b027` |
| PR empilée | **#93** (à créer sur cette branche) |
| Release cible | `v0.2.0-lifestyle.4-r4-qa` · vc **1114** |
| Release précédente | `v0.2.0-lifestyle.4-r3-qa` · vc **1113** |

## Matrice lots (honnête)

| Lot | Statut | Preuve / réserve |
|-----|--------|-------------------|
| **A** Intégrité étoiles | **Fait** (code) | `ledger_positive` / `ledger_categories` excluent `lifestyle-achievement:*` ; familles vape/porn ajoutées ; bouton `Récupérer +N pts` ; tests `v1-lifestyle-04-r4.test.ts` ; **Gate A Android** : Jest + smoke écran succès CI — **claim → solde téléphone non capturé dans ce run** |
| **B** Reset | **Fait** (code) | `invalidateStaleEconomyRefresh` au reset ; pas de `refresh()` post-wipe avant onboarding ; tests R2/R3/R4 ; **Gate B** : pas de parcours Paramètres smoke (interdit `pm clear` pour gate) |
| **C** Chronos & Accueil | **Fait** (code) | Filtre chronos inactifs Lifestyle ; `completeRunningChallenge` par type ; test structure CampChronoSummaries ; **Gate C** Android multi-chronos : **non automatisé** |
| **D** RPG visible | **Partiel** | `goals.tsx` feedback sans XP/éclats ; Vape/Porn/Divers/Sport trackers ; notifs bridge déjà à 0 or en Lifestyle — audit complet notifs / Eloria non exhaustif |
| **E** Objectifs | **Hérité R3** | 3 sections + `v1-lifestyle-04-r3-objectives.test.ts` ; cartes compactes weekly/personal : inchangé |
| **F** Calendrier & journal | **Hérité R3** | Semaine 7j journal ; pas de vue mois dédiée journal |
| **G** Bilan | **Hérité R3** | Stats approfondies ; lien succès ; pas test double-count abstinence |
| **H** Visuel | **Ouvert** | 6 thèmes existants ; captures `media/lifestyle-04-r4-captures/` **vide** |
| **I** Release | **CI push** | Workflow `v1/lifestyle-04-r4` vc 1114 ; release après CI vert |

## Gates Android

| Gate | Automatisé | Manuel / réserve |
|------|------------|------------------|
| **A** succès → solde → récupérer | `v1-lifestyle-04-r4.test.ts` (100→110, ledger_positive) | Téléphone : récupérer ★, vérifier en-tête points |
| **B** reset Paramètres UI | `v1-lifestyle-04-r2.test.ts` + invalidation store R4 | Téléphone : export → REINITIALISER → onboarding zéro |
| **C** multi-chronos Accueil | Structure code + smoke onglets | Scénario force-close non scripté |

## Fichiers modifiés (lots A–D, I)

- `src/state/appStore.ts` — invalidation refresh économie au reset
- `src/design-system/DataManagementSettingsSection.tsx` — reset sans refresh concurrent
- `src/domain/services/lifestyleAchievementService.ts` — métriques ledger + vape/porn
- `src/data/content/lifestyleAchievementsCatalog.ts` — paliers abstinence vape/porn
- `src/design-system/LifestyleAchievementFamiliesPanel.tsx` — libellé montant exact
- `src/design-system/CampChronoSummaries.tsx` — filtre actifs + clôture par type
- `app/(tabs)/goals.tsx` — feedback habitudes sans RPG
- `src/design-system/VapeTracker.tsx`, `PornTracker.tsx`, `DiversTracker.tsx`, `SportTracker.tsx` — copy Lifestyle
- `src/tests/v1-lifestyle-04-r4.test.ts` — nouveaux tests
- `.github/workflows/android-internal-qa.yml` — branche R4, vc 1114, publish

## Checklist test manuel (joueur)

1. Upgrade depuis [4-r3-qa APK](https://github.com/Srixtek/lifequest-renaissance/releases/download/v0.2.0-lifestyle.4-r3-qa/lifequest-internalqa-v0.2.0-lifestyle.4-r3-qa.apk) (1113) → **4-r4-qa** (1114).
2. Journal → succès → **Récupérer +10 pts** → solde +10.
3. Accueil : seuls chronos **actifs** ou avec paliers à récupérer ; démarrer depuis Habitudes / trackers.
4. Paramètres → export → `REINITIALISER` → onboarding vide → restore sauvegarde.
5. Habitudes : toasts sans mention XP/or/éclats.

## Release (post-CI)

| Champ | Valeur attendue |
|-------|-----------------|
| Tag | `v0.2.0-lifestyle.4-r4-qa` |
| APK | `lifequest-internalqa-v0.2.0-lifestyle.4-r4-qa.apk` |
| SHA-256 | *(à compléter après publish CI / curl)* |