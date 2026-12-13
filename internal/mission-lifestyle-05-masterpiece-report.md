# LIFESTYLE 05 MASTERPIECE — Rapport checkpoints

> **Qualification** : **M0 fermé** — smoke GOAL 1–10. **M1 jalon 1115 publié**. **M2 Accueil livré** — release **1116** au vert CI.

| | |
|--|--|
| Branche | `v1/lifestyle-05-masterpiece` |
| HEAD | `f18fd25` (gate M0) ; tranche M1 sémantique en commit suivant |
| PR | [**#95**](https://github.com/Srixtek/lifequest-renaissance/pull/95) |
| Audit M0 | `internal/masterpiece-product-audit.md` |

## M0 — preuve CI (bloquant levé)

| | |
|--|--|
| Run | [48525388106](https://github.com/Srixtek/lifequest-renaissance/actions/runs/48525388106) |
| Commit | [`f18fd25`](https://github.com/Srixtek/lifequest-renaissance/commit/f18fd25515dd8e97cbdb522072abdd59c8cde5e1) |
| Jobs | build-internal-apk **success** · emulator-smoke **success** (GOAL 1–10) · publish-internal-qa-release **skipped** |

Correctifs clés : transactions restore post-wipe (`0890329`) ; visibilité gate QA + smoke camp/points (`f18fd25`).

## Matrice : nouveau MASTERPIECE vs hérité R4

| Ckpt | % | Nouveau MASTERPIECE | Hérité R4 | Gate |
|------|---|---------------------|----------|------|
| **M0** | **100%** | Gate Jest + smoke 1–10 ; QA restore isolé ; snapshots multi-champs | Ledger étoiles R3/R4 | **OK** @ `f18fd25` |
| **M1** | 52% | `semanticTokens` 6 thèmes ; `MasterpieceListRow` / `MasterpieceFilterChip` ; adoption Card/Header/MetricTile/Bilan KPIs | Palettes thèmes | Captures device H |
| **M2** | **100%** | Hero DS, chronos projection SVG+frise, FilterChip actions, hub carte | Trackers profonds (M3) | **OK** CI [49042668085](https://github.com/Srixtek/lifequest-renaissance/actions/runs/49042668085) · release **1116** |
| **M3** | 52% | Hub ListRow sémantique | 7 trackers logique | Shell tracker par nature |
| **M4** | 50% | Notes Journal MASTERPIECE | Semaine 7j, agrégats | Calendrier commun |
| **M5** | 58% | KPI Bilan DS + sparkline historique | Charts bilan | SVG bilan complet |
| **M6** | 48% | QA restore hors BackupSettings | Reset Paramètres | Finitions |
| **M7** | 20% | Smoke validé ; publish 1115 off | — | APK direct fin mission |

Store bilan : `/cursor/stores/bc-a1167d28-b363-45dd-81da-abe99d485f64/docs/mission-lifestyle-05-m1-m7-status.md`

## M0 gate renforcé (détail)

| # | Assertion | Jest | Smoke |
|---|-----------|------|-------|
| 1 | Montant exact +10 `first_journal` | ✅ | delta=10 |
| 2 | 2e claim idempotent | ✅ | solde inchangé |
| 3 | Export échec UI = fail | empreinte KO ✅ | wait export obligatoire |
| 4 | Fichier .lqbackup + import valide | ✅ | — |
| 5 | Restore compare snapshot multi-champs | ✅ | conforme ou camp+points |
| 6 | QA restore isolé | ✅ | gate QA onboarding |
| 7 | Import standard | `importBackupPayload` ✅ | — |

## Release

| Jalon | versionCode | Tag | Statut |
|-------|-------------|-----|--------|
| M1 | **1115** | `v0.2.0-lifestyle.5-masterpiece-qa` | **Publiée** |
| M2 | **1116** | [v0.2.0-lifestyle.5-masterpiece-m2-qa](https://github.com/Srixtek/lifequest-renaissance/releases/tag/v0.2.0-lifestyle.5-masterpiece-m2-qa) | **Publiée** (SHA `23102f8e…`) |

**M2** : APK direct sur GitHub release quand workflow Internal QA vert (notes = nouveau Accueil vs hérité).

## Checklist manuel (M1 tranche 1)

1. Changer de thème (Paramètres) : Bilan KPIs et hub Habitudes conservent contrastes (tokens sémantiques).
2. Bilan → vue d’ensemble : tuiles catégories cliquables ; chips métrique évolution en style MASTERPIECE.
3. Smoke M0 non régressé (prochain push Android uniquement à checkpoint UX M1 significatif).