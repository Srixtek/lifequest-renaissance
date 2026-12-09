# LIFESTYLE 04-R4 — Rapport

> **Validation produit complète** : **NON** — release **QA avec réserve** (gates bloquantes **A** et **B** non démontrées sur téléphone joueur).

| | |
|--|--|
| Branche | `v1/lifestyle-04-r4` |
| HEAD | `45b870a9fc0c4594e8dc5ff360144328752740a0` |
| PR empilée | [**#94**](https://github.com/Srixtek/lifequest-renaissance/pull/94) sur **#93** |
| CI | [Run #48292836305](https://github.com/Srixtek/lifequest-renaissance/actions/runs/48292836305) — **vert** |
| Release | [`v0.2.0-lifestyle.4-r4-qa`](https://github.com/Srixtek/lifequest-renaissance/releases/tag/v0.2.0-lifestyle.4-r4-qa) · prerelease **false** |
| Package | `lifequest.renaissance.internalqa` · versionCode **1114** · versionName `0.2.0-lifestyle.4-r4-qa` |
| APK direct | [lifequest-internalqa-v0.2.0-lifestyle.4-r4-qa.apk](https://github.com/Srixtek/lifequest-renaissance/releases/download/v0.2.0-lifestyle.4-r4-qa/lifequest-internalqa-v0.2.0-lifestyle.4-r4-qa.apk) |
| Captures smoke | store `media/lifestyle-04-r4-captures/` (`01`–`11`, `goals.txt`, `assertions.txt`) |

## Vérification curl + SHA-256 (agent)

```bash
curl -fsSL -o lifequest-internalqa-v0.2.0-lifestyle.4-r4-qa.apk \
  'https://github.com/Srixtek/lifequest-renaissance/releases/download/v0.2.0-lifestyle.4-r4-qa/lifequest-internalqa-v0.2.0-lifestyle.4-r4-qa.apk'
sha256sum lifequest-internalqa-v0.2.0-lifestyle.4-r4-qa.apk
```

```
28f162495077eb4def79b077562b7e404fde304fa088484f2fc788d5269d1adf
```

(Cohérent avec asset release GitHub et notes de release CI.)

## Matrice lots

| Lot | Statut | Cause / correction / preuve / réserve |
|-----|--------|--------------------------------------|
| **A** Étoiles & succès | **Fait (code+CI partiel)** | Exclusion `lifestyle-achievement:*` du `ledger_positive` ; paliers vape/porn ; bouton `Récupérer +N pts` ; `v1-lifestyle-04-r4.test.ts` ; smoke GOAL-5 écran succès. **Réserve Gate A** : pas de tap « Récupérer » ni vérif solde header. |
| **B** Reset | **Fait (code)** | `invalidateStaleEconomyRefresh` ; reset sans `refresh()` avant onboarding ; Jest R2/R4. **Réserve Gate B** : smoke démarre par `pm clear` (hors brief) — pas export → `REINITIALISER` UI. |
| **C** Chronos & Accueil | **Fait (code+CI partiel)** | Filtre chronos inactifs Lifestyle ; `completeRunningChallenge` ; smoke GOAL-2 chronos + GOAL-3/9 accueil. **Réserve Gate C** : pas multi-chronos → actions Accueil → persistance bout-en-bout. |
| **D** RPG visible | **Partiel** | `goals.tsx`, Vape/Porn/Divers/Sport trackers ; smoke vérifie absence « or » wallet Accueil. Réserve : audit notifs / chaînes Eloria non exhaustif. |
| **E** Objectifs | **Hérité R3** | Voir fichiers ci-dessous — pas de refonte cartes weekly/personal dans R4. |
| **F** Calendrier & journal | **Hérité R3** | Semaine 7j + filtres ; pas vue mois journal dédiée. |
| **G** Bilan | **Hérité R3** | Stats / graphiques ; pas test double-count abstinence. |
| **H** Visuel | **Partiel** | Captures smoke émulateur (pas grille 320/360/393 × 6 thèmes). |
| **I** Release | **Fait** | Tag + APK + SHA ; upgrade depuis 4-r3-qa (1113) à valider téléphone. |

### Lots E / F / G — hérité R3 (fichiers de référence)

| Lot | Fichiers |
|-----|----------|
| **E** | `app/(tabs)/objectives.tsx`, `src/design-system/LifestyleMissionsOverview.tsx`, blocs quêtes quotidiennes/hebdo, `src/tests/v1-lifestyle-04-r3-objectives.test.ts` |
| **F** | `app/(tabs)/journal.tsx`, `src/design-system/LifestyleJournalWeekCalendar.tsx`, `src/domain/services/journalDayAggregateService.ts` |
| **G** | `app/(tabs)/stats.tsx`, services bilan / analytics (`lifestyleBilanAdvancedService`, composants graphiques bilan) |

## Gates Android

| Gate | CI / Jest (prouvé) | Manuel téléphone (manquant) |
|------|-------------------|-----------------------------|
| **A** (bloquant) | Jest 100→110 idempotent ; smoke deep link succès + texte « Récupérer » / paliers (`11-achievements.png`) | Journal → débloquer → **Récupérer +N pts** → total header +10 → retry / persistance |
| **B** (bloquant) | `v1-lifestyle-04-r2.test.ts` wipe ; invalidation store R4 | Paramètres : export → `REINITIALISER` → onboarding vide → reopen → restore (**sans** `adb clear` / désinstall) |
| **C** | Smoke : chronos (`04-chronos.png`), 5 onglets, offline + force-close (`GOAL 1–4`) | Multi-chronos actifs → actions depuis Accueil → force-close → solde / journal |

### Smoke emulator — couverture vs gates (run #48292836305)

```
GOAL-1 PASS  # boot + seed
GOAL-2 PASS  # deep link challenges / chronos
GOAL-3 PASS  # 5 onglets, 7 habitudes, accueil sans « or » wallet
GOAL-4 PASS  # offline + force-close
GOAL-5 PASS  # écran succès lifestyle (UI seulement — claim ★ non automatisé)
```

Script : `scripts/android-internal-smoke.sh` — commentaire explicite ligne 228 : réclamation étoile **non** automatisée. Install initiale utilise `pm clear` → **ne couvre pas Gate B**.

## Fichiers modifiés R4 (code)

- `src/state/appStore.ts`, `DataManagementSettingsSection.tsx`
- `lifestyleAchievementService.ts`, `lifestyleAchievementsCatalog.ts`, `LifestyleAchievementFamiliesPanel.tsx`
- `CampChronoSummaries.tsx`, `goals.tsx`, trackers Vape/Porn/Divers/Sport
- `src/tests/v1-lifestyle-04-r4.test.ts`, `.github/workflows/android-internal-qa.yml`

## Checklist manuel joueur (post-install)

1. Upgrade 1113 → 1114 via APK release ci-dessus.
2. Gate **A** : note journal → succès → **Récupérer +10 pts** → vérifier points.
3. Gate **B** : Paramètres → export → reset confirmé → onboarding vide.
4. Gate **C** : démarrer chronos depuis Habitudes → actions Accueil → force-close.
5. Habitudes : feedback sans XP/or/éclats.