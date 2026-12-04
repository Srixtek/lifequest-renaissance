---
cursor:
  subagentId: "bc-353f9249-dda0-5f35-babf-9f1e952f9585"
---

# V1-10I-B — Final product acceptance

**Branche :** `v1/10i-b-final-acceptance` · **Base :** `v1/10i-a-daily-acceptance` (PR [#77](https://github.com/Srixtek/lifequest-renaissance/pull/77))

## Synthèse B01–B09

| Lot | Statut | Fichier(s) | Test / gate | Preuve | Limite |
|-----|--------|------------|-------------|--------|--------|
| **B01** Économie résiduelle | **OK** | `economyCompensationService.ts` (inchangé) · `src/tests/v1-10iBFinalAcceptance.test.ts` | 10 scénarios SQLite S01–S10 + suite héritée `v1-10fREconomyCorrectness.test.ts` | Jest S01–S10 verts · legacy part 4/12÷3 · paid=net+dette | Annulation séquentielle de plusieurs preuves legacy recalcule `allocCount` (S01 = 1ʳᵉ preuve seule) ; couverture complète hebdo figée dans 10F-R1-C |
| **B02** Sauvegarde QA18/19 + porn | **OK** | `habitCategories.ts` (`categoryForGoal`) · `backupService` (hérité) | `v1-10iBFinalAcceptance` B02 · `preview19MigrationQa` · `v1-10fR2TrackersSaveIntegrity` R2-G | Restore double import sans double ledger · `porn_abstinence` + `category_id=personnel` → UI `porn` | Matrices QA18/19 non rejouées manuellement sur émulateur |
| **B03** Sept habitudes services | **OK** | Services trackers (`vapeTrackerService`, `alcoholTrackerService`, …) | `v1-10iBFinalAcceptance` parcours B03 (SQLite) | 7 familles via API service, pas grep UI | Pas E2E navigation complète Android |
| **B04** Bilan KPI + charts | **OK** | `bilanAdvancedService.ts`, `BilanCharts.tsx` | B04 géométrie + KPI 7 tuiles · hérité `v1-10iARDailyCorrections` | viewBox ≥320 · bar x=i×16+2 · line x=i×20+10 · porn bucket TZ Paris | Pas re-capture visuelle bilan |
| **B05** RPG smoke | **OK** | `kingdomService.ts` | B05 combat victoire | Aucune ligne `wallet_ledger` or ajoutée en combat ordinaire | Pas smoke Eloria 100 étapes sur VM |
| **B06** Android / émulateur | **PARTIEL** | `package.json` scripts | `npx expo export --platform android` | Export `dist/` OK (bundle HBC 9MB) | **Pas d’émulateur** ni APK interne sur cette VM (`adb`/émulateur absents) ; priorité GHA/équipe locale |
| **B07** qa-visual-current | **OK** | `scripts/qa-visual-current.mjs` · `qa/visual/capture-metadata.json` | `npm run qa:visual:current` · rejet `loading`/`invalid` | **46** captures `current` · empreinte `df25ceec9d1a1b0c` (maj post `habitCategories`) | PNG non recapturés : metadata sync seulement ; pas d’état loading dans le manifest actuel |
| **B08** Finitions | **OK** | `ItemTile.tsx`, `HeroSkillTreeGrid.tsx`, `camp.tsx`, `KingdomScene.tsx` | `v1-10iBFinalAcceptance` B08 · `v1-10iADailyAcceptance` I-A13 | ItemTile 2 lignes · pas pseudo accueil · connectors skill | Pas refonte artistique RPG demandée |
| **B09** Gates | **OK** | — | Voir tableau gates ci-dessous | Tous verts sauf émulateur B06 | 1 test skip UI vape (plafond) |

## B01 — Détail des 10 scénarios SQLite

| # | Nom | Assertion clé |
|---|-----|----------------|
| S01 | Legacy share | `gross_gold = 4` avec 12 or / 3 alloc NULL |
| S02 | Net + dette hebdo | `reversedGold=0`, `debtGold>0` après dépense totale |
| S03 | Idempotence | 2ᵉ compensation sans nouveau trace |
| S04 | Append-only | Ledger hebdo conservé |
| S05 | Plafond brut | Annulation palier ne baisse pas brut journalier |
| S06 | Fenêtre UTC | Veille exclue |
| S07 | Dette palier | Compensation solde 0 → dette 5 |
| S08 | Parts figées | `weekly_bonus_share` prioritaire |
| S09 | Headroom | Σ traces ≤ paid |
| S10 | Repay hebdo | Remboursement dette compte dans paid |

## Gates B09

| Gate | Résultat | Détail |
|------|----------|--------|
| `npm run typecheck` | **OK** | `tsc --noEmit` |
| Jest `--runInBand` | **OK** | **126** suites · **1188 pass** · **1 skip** · **0 fail** |
| Skip | — | `vapeTrackerUi.test.tsx` — « plafond » UI (hérité) |
| Nouveautés 10I-B | +19 tests | `v1-10iBFinalAcceptance.test.ts` (+2 assertions habitCategories) |
| `npx expo export --platform android` | **OK** | `dist/_expo/static/js/android/entry-*.hbc` |
| SQLite Node (`node:sqlite`) | **OK** | Suites `nodeSqliteAvailable()` exécutées |
| Backup QA18/19 | **OK** | Via suites héritées + B02 |
| `npm run qa:visual` | **OK** | 86 PNG |
| `npm run qa:visual:integrity` | **OK** | SC01/SC05 historical |
| `npm run qa:visual:current` | **OK** | 46 current · fingerprint `df25ceec9d1a1b0c` |
| Émulateur Android interne | **NON VALIDÉ** | VM cloud sans device |
| APK release publié | **N/A** | Hors scope |

## Anomalies

### Bloquantes

Aucune pour les gates automatisés livrés sur cette VM.

### Non bloquantes

| Id | Description |
|----|-------------|
| NB-01 | Pas de run émulateur / APK interne sur agent cloud (B06 partiel). |
| NB-02 | Empreinte visuelle mise à jour sans re-capture PNG (changement logique `categoryForGoal` seul). |
| NB-03 | Legacy hebdo : parts 4+4+4 sur annulations enchaînées non garanties sans `weekly_bonus_share` (documenté S01). |

## Fichiers modifiés (10I-B)

- `src/data/content/habitCategories.ts` — override template `porn_abstinence` / `freq_regulation`
- `src/tests/habitCategories.test.ts`
- `src/tests/v1-10iBFinalAcceptance.test.ts` (nouveau)
- `scripts/qa-visual-current.mjs` — rejette `loading` / `invalid`
- `qa/visual/capture-metadata.json` — `renderSourceFingerprint` `df25ceec9d1a1b0c`
- `internal/mission-v1-10i-b-report.md`

## Checklist test manuel

- [ ] Émulateur : install APK debug / export + smoke 7 habitudes + bilan
- [ ] Sauvegarde QA19 : export → import → or/éclats/FK
- [ ] Pornographie : objectif historique `personnel` affiché sous catégorie Pornographie
- [ ] `npm run qa:visual:current` vert au HEAD livré
- [ ] Combat : victoire sans gain d’or wallet