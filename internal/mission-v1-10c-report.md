---
cursor:
  subagentId: "bc-929d6965-63c1-5abd-ac68-1c017105750a"
---

# Mission V1-10C — DAILY LIFE, STATISTICS & RPG FINISHING

**Branche:** `v1/10c-daily-polish` · **Base:** `v1/10b-visual-system` @ `c4a6b5c74cca982f17d0bb6edc245fae9f68caf7`

## Gates

| Gate | Résultat |
|------|----------|
| `npm run typecheck` | OK |
| `npm test` | **997 pass**, 1 skip (`vapeTrackerUi`) — baseline 980 + 17 nouveaux |
| Schéma migrations | ≥ **034** (assert QA19) |
| `npx expo export --platform android` | OK → `dist/` |
| APK / merge `main` | Non (STOP) |

## Tableau de conformité (spec coordinateur)

| § | Demande | Statut | Preuves / limites |
|---|---------|--------|-------------------|
| 1 | Headers unifiés (Category compact, wallet 48dp no-wrap, RPG chevron, forge scroll) | **Réalisée** | `CategoryHeader`, `TabWalletTitleBar`, `RpgScreenHeader`, `forge.tsx` + tests `v1-10cDailyPolish` §headers |
| 2 | Accueil / onglets portefeuille | **Réalisée** | Inchangé 10A/10B ; vérif structurelle tests 10C |
| 3 | Habitudes / missions icônes | **Partielle** | Pas de changement asset cette mission ; GameIcon 10B conservé |
| 4 | Chronos structure commune | **Partielle** | `ChronoPanelShell.tsx` ajouté (pas branché partout) ; `AbstinenceChronoPanel` inchangé |
| 5 | Calendriers harmonisés + détail sous calendrier | **Réalisée** | Trackers déjà sur `TrackerMonthCalendarSection` ; FR via `monthTitleFr` |
| 6 | `trackerMonthVisuals` dayStartHour profil + audit UTC | **Réalisée** | Params optionnels + test nuit `screenFreeMonthVisualsForDb` ; requête élargie `lo` −2j |
| 7 | États calendrier non couleur seule | **Réalisée** | `bilanDayVisualA11y.ts` + `accessibilityLabel` sur `MonthlyCalendar` |
| 8 | Bilan 7 catégories | **Réalisée** | `stats.tsx` chips habitudes + porn ; refonte profonde hors scope |
| 9 | `bilanAdvancedService` unités stables | **Réalisée** | `evolutionSeriesUnit` testé (existant + smoke 10C) |
| 10 | Divers 3/3 bloqué | **Réalisée** | `DiversTracker` ActivityCard « Bloqué » (régression 10A-R2) |
| 11 | Proches reward path visible | **Réalisée** | `notifyRealActionReward` sur appels (test grep) |
| 12 | Sans écran milestones bar | **Réalisée** | `ScreenFreeMilestoneBar` |
| 13 | Royaume campagne titre dynamique | **Réalisée** | `KingdomZoneGrid` + a11y aligné |
| 14 | `BuildingUpgradeCard` | **Réalisée** | Bastion scroll liste, remparts, forge |
| 15 | Bastion sans carte royaume | **Réalisée** | Liste + scroll ; pas de `KingdomScene` |
| 16 | Pyramide skills `[[1],[2],[3],[4,5],[6]]` | **Réalisée** | `skillTreeLayout.ts`, connecteurs `HeroSkillTreeGrid`, tests 10B/10C |
| 17 | Portrait / combat UI | **Partielle** | Portrait overflow déjà présent ; combat panel non refondu |
| 18 | Tests §16 + QA19 restore | **Réalisée** | `v1-10cDailyPolish.test.tsx` (+ `preview19MigrationQa` existant) |
| 19 | Visual QA §17 | **Non** | Pas émulateur / COOP sqlite wasm ; harness RTL seulement (comme 10B) |

## Fichiers principaux

- Headers : `CategoryHeader.tsx`, `TabWalletTitleBar.tsx`, `RpgScreenHeader.tsx`
- Domaine : `trackerMonthVisualsService.ts`, `bilanDayVisualA11y.ts`
- RPG : `skillTreeLayout.ts`, `HeroSkillTreeGrid.tsx`, `KingdomZoneGrid.tsx`, `kingdom/BuildingUpgradeCard.tsx`, `app/kingdom/{bastion,remparts,forge}.tsx`
- UX : `ScreenFreeMilestoneBar.tsx`, `ChronoPanelShell.tsx` (shell prêt)
- Tests : `v1-10cDailyPolish.test.tsx`, ajust. `adventureArenaCampaignUi`, `v1-10bVisualSystem`
- Doc repo : `internal/mission-v1-10b-report.md` (copie store)

## Visual QA (honnêteté)

- **Captures multi-width / thème / device :** non exécutées (même contrainte 10B).
- **Fixtures RTL :** `v1-10cDailyPolish` + suite `v1-10bVisualSystem` vertes.
- **Pas de HTML visuel factice** généré.

## Checklist test manuel

1. Quêtes → catégorie : `‹ Habitudes`, titre + or/éclats sur une ligne (pas de wrap).
2. Royaume → zone : chevron ‹ retour, portefeuille ; campagne titre = zone courante.
3. Bastion : liste des 4 bâtiments scrollable, cartes upgrade communes.
4. Forge : en-tête fixe, scroll équipement ; pas de double titre doré.
5. Héros → Compétences : rangées 1 / 1 / 1 / 2 / 1 + libellés Spécialisations / Ultime.
6. Sans écran chrono libre : barre paliers 15 min → 8 h.
7. Calendrier (Bilan ou tracker) : lecteur d’écran annonce l’état du jour (pas couleur seule).
8. Divers : 3 confirmations → bouton « Bloqué ».
9. Proches : enregistrer appel → overlay récompense.
10. Backup / restore (paramètres) : or et éclats conservés (QA19).

## Écarts / dette 10D

- Brancher `ChronoPanelShell` sur marche / sans écran / abstinences.
- Visual QA device + screenshots pipeline.
- Combat UI polish + hero sprite trim fin (Kenney scale).
- Bilan « refonte » visuelle charts (au-delà des 7 filtres existants).