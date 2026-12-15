# MASTERPIECE REDEMPTION — Rapport synthèse

**Branche:** `v1/lifestyle-05-masterpiece`  
**PR:** [#95](https://github.com/Srixtek/lifequest-renaissance/pull/95)  
**HEAD livrable smoke U1:** `4fc7c3d` (seed `UpgradeU1seed` + skip claim M0 si U1 déjà crédité).

## Livrables

| Phase | Statut | Artefact |
|-------|--------|----------|
| A | ✅ | `internal/mission-lifestyle-05-redemption-bugs-report.md` |
| B | ✅ | `internal/mission-lifestyle-05-redemption-integrity-report.md`, fixture `lifestyleRedemptionFixture.ts` |
| C | ✅ (doc) | `docs/mission-lifestyle-05-art-direction-proposals.md` |
| D | ✅ | Lumière atelier — voir § ci-dessous |
| E | 🟡 en cours | Store `before/` OK · `after/` via artefact smoke CI @ `4fc7c3d` + fixture `qa/fixtures/lifestyle-redemption-gate.lqbackup` |
| F | ✅ | Jest + gates M0 inchangés ; tests `redemption-a/b/d` + M7 |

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
| Store `media/masterpiece-redemption/before/` | Comparatif Phase A (émulateur historique) |
| Store `media/masterpiece-redemption/after/` | Sync `scripts/sync-masterpiece-redemption-store.mjs` depuis artefact `android-internal-smoke-*` |
| `qa/fixtures/lifestyle-redemption-gate.lqbackup` | Export Jest `EXPORT_LIFESTYLE_REDEMPTION_GATE=1` (gate M0 / grille 90j) |

## CI @ `4fc7c3d` (run 127)

- **build-internal-apk** : échec résolution `kotlin-gradle-plugin:2.2.0` dans composite `@react-native/gradle-plugin` (flake/portail) — **pas** un échec GOAL U1.
- Correctif poussé : patch `settings.gradle.kts` composite + warmup composite réactivé (voir commit post-`4fc7c3d`).
- **emulator-smoke** : non exécuté tant que l’APK ne build pas.

## GOAL U1 / CI smoke

- Smoke **refuse** lecture points vide et **0→0** (données réelles requises sur APK précédent).
- **Chaîne recommandée** (sans release publique) :
  1. Builder / réutiliser APK `m6-r-qa` (vc ≥1122) avec parcours smoke M0 jusqu’à claim `first_journal` (points > 0).
  2. Déposer l’artefact comme `prior-m6r.apk` / `INTERNAL_PRIOR_APK_URL` pour le job `build-internal-apk`.
  3. Run upgrade install-over → M7/Masterpiece ; GOAL U1 compare points avant/après.
- Alternative QA : `EXPO_PUBLIC_LIFESTYLE_QA_RESTORE` + backup exporté après fixture B (non publié sur GitHub Releases).

Détail : `internal/mission-lifestyle-05-redemption-integrity-report.md` (section GOAL U1).

## Limitations restantes

1. **Captures après Phase D** non toutes déposées (émulateur requis, base fixture).
2. **GOAL U1** peut faire échouer CI tant que l’APK précédent n’a pas de solde points > 0 — comportement voulu.
3. **Choix DA** : Nocturne cabinet non implémenté ; Lumière atelier seulement.
4. **Pas de merge / main / GitHub Release** — attente validation propriétaire sur captures.
5. Perf base remplie : smoke Jest sur fixture, pas benchmark device formalisé.

## Checklist propriétaire

- [ ] Valider captures `before` vs `after`
- [ ] Confirmer DA Lumière atelier ou demander Nocturne
- [ ] Autoriser release APK / tag si OK