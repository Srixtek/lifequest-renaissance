# MASTERPIECE REDEMPTION — Rapport synthèse

**Branche:** `v1/lifestyle-05-masterpiece`  
**PR:** [#95](https://github.com/Srixtek/lifequest-renaissance/pull/95)  
**HEAD redemption (CI + smoke):** `27ed3b7` (M0 journal post-U1, wallet quiet, ktfmt — GOAL 1–10).

## Livrables

| Phase | Statut | Artefact |
|-------|--------|----------|
| A | ✅ | `internal/mission-lifestyle-05-redemption-bugs-report.md` |
| B | ✅ | `internal/mission-lifestyle-05-redemption-integrity-report.md`, fixture `lifestyleRedemptionFixture.ts` |
| C | ✅ (doc) | `docs/mission-lifestyle-05-art-direction-proposals.md` |
| D | ✅ | Lumière atelier — voir § ci-dessous |
| E | 🟡 partiel → harness étendu | Store @ **`27ed3b7`** : `comparatif-phase-a-d-27ed3b7.html` + **`comparatif-phase-e-27ed3b7.html`** · 8 onglets D + backup M0 · trackers/thèmes PNG au prochain smoke |
| F | ✅ | Jest + gates M0 inchangés ; tests `redemption-a/b/d/e` + M7 (**93** tests `v1-lifestyle-05`) |

## Phase D — Lumière atelier (implémenté)

Primitives :

- `MasterpieceCard.accentBorderColor` (bord gauche 3 px)
- `MasterpieceProgressStrip` (4 px)
- `atelierKpiValueStyle` (tabular nums)

Écrans :

- **Accueil:** cartes missions / routines / points avec accents ; chronos vides masqués (Phase A)
- **Habitudes:** hub 2 colonnes, KPI, progression du jour par catégorie
- **Trackers ×7:** `MasterpieceTrackerShell` — rail accent catégorie
- **Objectifs:** sections missions / perso / routines avec bords distincts
- **Journal:** timeline — rail vertical gauche
- **Bilan:** cartes KPI lifestyle — bord accent
- **Succès:** familles en `MasterpieceCard` + overlap corrigé (Phase A)
- **Sauvegardes:** carte accent avertissement

Moteurs métier : inchangés (SQLite réel, pas de données fictives en prod).

## Tests (preuve locale)

```bash
JEST_LIFESTYLE_PRODUCT=1 EXPO_PUBLIC_LIFESTYLE_PRODUCT=1 npx jest --config jest.config.cjs --ci --testPathPatterns=v1-lifestyle-05 --runInBand
```

Inclut : `redemption-a`, `redemption-b`, `redemption-d`, `m0-gate`, M2–M7.

## Captures

| Emplacement | Contenu |
|-----------|---------|
| Store `media/masterpiece-redemption/before/` | Comparatif Phase A (émulateur historique, partiel) |
| Store `media/masterpiece-redemption/after/` | Sync `scripts/sync-masterpiece-redemption-store.mjs` → `*-phase-d.png` + `*-phase-e.png` |
| Store comparatif | `comparatif-phase-a-d-<sha>.html` · **`comparatif-phase-e-<sha>.html`** (grille E + checklist) |
| `qa/fixtures/lifestyle-redemption-gate.lqbackup` | Export Jest `EXPORT_LIFESTYLE_REDEMPTION_GATE=1` (gate M0 / grille 90j) |

## CI @ `27ed3b7` (run 137)

- **build-internal-apk** + **emulator-smoke** : ✅ (GOAL U1 + **M0 gate GOAL 6–10** — journal skip si `UpgradeU1seed` visible).
- Artefact smoke : `android-internal-smoke-49681794040`.
- Run 134 (`69969b5`) : smoke partiel sur artefact ; Phase E resynchronisée sur 137.

## APK redemption vs GitHub Release

| Canal | Statut |
|-------|--------|
| **APK QA (réf. CI)** | Dernier build smoke vert @ `69969b5` (run 134) — SHA APK `80c84269…` lorsque le job publish tournait encore. |
| **GitHub Release** | **`d2da32c`** : `publish-internal-qa-release` **ne s’exécute plus** sur `v1/lifestyle-05-masterpiece` (build + smoke uniquement). |

Consigne propriétaire : Library [`mission-lifestyle-05-no-release-until-screenshots.md`](/cursor/stores/bc-a1167d28-b363-45dd-81da-abe99d485f64/internal/mission-lifestyle-05-no-release-until-screenshots.md). Pas de merge `main` sans OK captures (`comparatif-phase-a-d-27ed3b7.html`).

## GOAL U1 / CI smoke

- Smoke **refuse** lecture points vide et **0→0** (données réelles requises sur APK précédent).
- **Chaîne recommandée** (sans release publique) :
  1. Builder / réutiliser APK `m6-r-qa` (vc ≥1122) avec parcours smoke M0 jusqu’à claim `first_journal` (points > 0).
  2. Déposer l’artefact comme `prior-m6r.apk` / `INTERNAL_PRIOR_APK_URL` pour le job `build-internal-apk`.
  3. Run upgrade install-over → M7/Masterpiece ; GOAL U1 compare points avant/après.
- Alternative QA : `EXPO_PUBLIC_LIFESTYLE_QA_RESTORE` + backup exporté après fixture B (non publié sur GitHub Releases).

Détail : `internal/mission-lifestyle-05-redemption-integrity-report.md` (section GOAL U1).

## Limitations restantes (Phase F)

1. **Grille Phase E complète** : run smoke **137** (`27ed3b7`) antérieur au harness trackers/thèmes — Library synchronisée ; PNG `tracker-*` / `theme-*` au prochain CI vert.
2. **Comparatifs « avant »** : partiels (5 écrans Phase A) ; trackers/thèmes = captures « après » + Jest sémantique 6 thèmes.
3. **GOAL U1** : comportement voulu si APK précédent sans solde > 0.
4. **DA** : Nocturne cabinet non implémenté.
5. **Pas de merge `main` / GitHub Release** jusqu’à validation propriétaire (`comparatif-phase-e-*.html`).
6. **Perf device** : fixture 90j en Jest, pas de benchmark formel sur émulateur.

## Checklist propriétaire

- [ ] Valider captures `before` vs `after`
- [ ] Confirmer DA Lumière atelier ou demander Nocturne
- [ ] Autoriser release APK / tag si OK