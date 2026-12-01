# V1-10A-R — Rapport de conformité (repo)

| Champ | Valeur |
|-------|--------|
| **Branche** | `v1/10a-daily-experience` |
| **SHA (code)** | `4623d28` |
| **SHA (rapport)** | `2b06c28` |
| **PR** | https://github.com/Srixtek/lifequest-renaissance/pull/67 |
| **Base** | `v1/qa-preview18-release` (`841d504`) |
| **Schéma** | **034** (aucune migration additive) |
| **Mission** | V1-10A + remediation V1-10A-R |

## Gates

| Gate | Résultat | Notes |
|------|----------|-------|
| `npm run typecheck` | OK | — |
| `npm test --runInBand` | **951** pass, **1** skip | Skip : `vapeTrackerUi` |
| `npx expo export --platform android` | OK | `dist/` |
| Backup QA18 + `PRAGMA foreign_key_check` | Partiel | Couvert par suites héritées `v1-09i` / `v1-09j` ; non rejoué sur VM de cette run |
| APK QA18 | N/A | Hors scope mission |

## Tableau conformité §1–§13

Colonnes : **Statut** (Réalisée / Partielle / Non) · **Vérification** · **Limite**

| § | Thème | Statut | Vérification | Limite |
|---|--------|--------|--------------|--------|
| **1** | Navigation, reprise combat (`active` seulement), routes mode-aware | Réalisée | `adventure.tsx` ; tests structurels 10A + UI `adventureArenaCampaignUi` | — |
| **1** | Forge scrollable | Réalisée | `ScrollView` dans `app/kingdom/forge.tsx` | — |
| **1** | Route Remparts dédiée | Réalisée | `/kingdom/remparts` + tuile | — |
| **1** | Outcome combat — navigation grille | Réalisée | Campagne « en cours » : `active` seul (pas `outcome`) | Reprise bandeau séparée inchangée |
| **2** | Portefeuille or + éclats en ligne titre | Réalisée | `TabWalletTitleBar` (5 onglets + `CategoryHeader`) | Aide = `Alert` ; pas tooltip inline |
| **2** | Accueil sans pseudo / niveau / portrait héros | Réalisée | `camp.tsx` | `ForestScene` décorative conservée |
| **2** | Tap portefeuille | Partielle | Alerte texte plafonds | Pas écran dédié économie |
| **3** | Calendrier universel `MonthlyCalendar` | Partielle | Divers, Alcool, Sans écran via `TrackerMonthCalendarSection` | Proches/Bilan : déjà présent ailleurs |
| **3** | Sport / Vape / Porn — calendriers | Non | — | Non branchés cette passe |
| **3** | Détail jour (actions, qty, durées, corrections) | Non | Teintes jour uniquement | Pas de panneau détail + refresh post-action |
| **3** | Jour logique app (pas UTC `substr`) | Réalisée | `screenFreeMonthVisuals` + règle `alcoholLogicalDate` testée | Autres trackers : agrégats repo inchangés |
| **3** | Alcool — repères santé hors écran principal | Réalisée | Bloc long retiré, renvoi court | Texte légal complet : paramètres / help |
| **4** | KingdomZoneGrid 4 tuiles égales + icônes | Réalisée | `minHeight: 88`, emoji icônes 26sp | Pas SVG 44–56dp dédiés |
| **4** | Barre campagne région / progression | Réalisée | Pressable + `ProgressBar` + `highestUnlocked` | Pas carte région illustrée |
| **4** | Arène redondante retirée | Réalisée | Lien secondaire arène supprimé | Arène via entraînement / campagne |
| **5** | Divers 3/jour **par activité** (stable id) | Réalisée | `countActiveCompletionsForActivity` + txn | — |
| **5** | UI Divers 0/3–3/3 par carte | Réalisée | Compteur par activité, `Refaire` désactivé à 3 | Pas compteur global jour |
| **5** | Tests Divers comportement | Réalisée | `v1-10a-rDailyExperience` (×3, indép., annulation, idempotence) | Jour logique divers : implicite via `local_date` |
| **6** | Sans écran — chrono libre sans cible obligatoire | Réalisée | `startChallengeSession(..., null)` bouton principal | — |
| **6** | Sessions à objectif préservées | Réalisée | Section repliable + chips durée | — |
| **6** | Reprise appli / fermeture | Réalisée | `AppState` + `displayElapsedSec` | — |
| **6** | Paliers 15m–8h | Réalisée | `SCREEN_FREE_MILESTONE_MINUTES` | Rail SVG abstinence non réutilisé |
| **6** | Récompense réelle ≥ 15 min | Réalisée | `SCREEN_SESSION_MIN_SEC` + test or SQLite | — |
| **6** | Pas nouvelle source d’or hors politique | Réalisée | `creditRealActionBase` inchangé | — |
| **7** | Composant upgrade bâtiment commun | Partielle | Bastion / Remparts écrans dédiés | Pas `KingdomBuildingUpgradeCard` factorisé |
| **7** | Remparts pas texte seul | Réalisée | Écran `remparts.tsx` + tuile | — |
| **7** | Forge / remparts — un retour | Réalisée | `headerShown: false` stack + `SecondaryLink` in-app | — |
| **8** | Hero 2 gauche / centre portrait 130–170 / 2 droite | Réalisée | `HeroPaperDoll` `bodyRow` + portrait clamp | — |
| **8** | Pieds centre bas | Réalisée | `feetRow` | — |
| **8** | Sprite / portrait trim | Partielle | `HeroPortraitArt` taille dynamique | Pas refonte assets |
| **9** | Filtres inventaire icônes | Partielle | Chips icônes + `accessibilityLabel` | Pas rangée horizontale scroll 48dp SVG |
| **9** | Potions / slots cohérents | Réalisée | Hérité 09C–09D | — |
| **10** | Arbre compétences — centres uniques | Partielle | `nodeCentersById` | Arêtes : estimation layout, pas mesure DOM |
| **10** | Libellés FR / fiche débloquer | Partielle | Hérité écrans competences | Pas refonte fiche |
| **11** | Bilan stats utiles | Partielle | Hérité `stats.tsx` / services | Pas refonte mission |
| **11** | Proches messages gain net | Partielle | `formatRealActionToast` + overlay | Pas audit exhaustif plafond/dette UI |
| **12** | Tests comportement > string-hunting | Partielle | +8 tests 10A-R SQLite ; 10A structurel conservé | Couverture visuelle non automatisée |
| **12** | Baseline Jest 932+1 skip | Réalisée | **951** pass, **1** skip | +19 vs baseline 932 (10A+10A-R) |
| **13** | Captures VisualQaHarness / émulateur | Non | Harness montable (test 10A) | Pas PNG royaume / héros / divers sur VM |

## Lots V1-10A (conservés)

| Lot | Contenu livré |
|-----|----------------|
| A | Combat resume active-only, forge scroll, `/kingdom/remparts` |
| B | Wallet partagé (évolué → `TabWalletTitleBar` en 10A-R) |
| C | Limite Divers (corrigée par activité en 10A-R), calendriers partiels |
| D | Tuile Remparts → route réelle |
| E | Paper doll, skill grid, filtres inventaire |
| F | Régressions Jest, notifications existantes |
| G | Validation structurelle ; captures non obtenues |

## Tests ajoutés / modifiés (10A + 10A-R)

| Fichier | Rôle |
|---------|------|
| `src/tests/v1-10aDailyExperience.test.ts` | Structurel lots A–G (wallet mis à jour TabWallet) |
| `src/tests/v1-10a-rDailyExperience.test.ts` | **+8** comportement Divers + sans écran |
| `src/tests/adventureArenaCampaignUi.test.tsx` | Barre campagne (plus lien arène) |

## Checklist test manuel

1. **Divers** : valider 3× la même activité → 4e refus ; valider 3× une autre activité → OK.
2. **Sans écran** : « Chrono libre » sans chip ; paliers ; objectif en section optionnelle ; ≥15 min pour toast or.
3. **Portefeuille** : Accueil, Quêtes, Royaume, Héros, Bilan — or/éclats à droite du titre.
4. **Royaume** : barre campagne, 4 tuiles icônes, reprise combat si actif uniquement.
5. **Forge** : scroll bas potions ; retour unique.

## Écarts ouverts (honnêteté)

- Calendriers **Sport / Vape / Porn** et **détail jour** calendrier : non livrés.
- **Building upgrade card** factorisée, **inventaire** barre scroll SVG, **graphe compétences** mesuré : partiels.
- **Captures** visuelles : non produites sur l’environnement agent.

## Référence store

Copie conforme du livrable projet : `/cursor/stores/bc-a1167d28-b363-45dd-81da-abe99d485f64/internal/mission-v1-10a-r-report.md` (tableau §1–13 développé dans ce fichier repo).