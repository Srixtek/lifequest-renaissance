# LIFESTYLE 05 MASTERPIECE — Rapport checkpoints

> **Qualification** : **QA avec réserves** — M0 gate Jest vert local ; smoke émulateur + M1–M6 substantiels en cours. **Pas de release 1115** tant que transformation perceptible incomplète.

| | |
|--|--|
| Branche | `v1/lifestyle-05-masterpiece` |
| PR | [**#95**](https://github.com/Srixtek/lifequest-renaissance/pull/95) |
| Audit M0 | `internal/masterpiece-product-audit.md` |

## Matrice : nouveau MASTERPIECE vs hérité R4

| Ckpt | % | Nouveau MASTERPIECE | Hérité R4 | Gate |
|------|---|---------------------|----------|------|
| **M0** | 90% | `v1-lifestyle-05-m0-gate.test.ts` (claim +10 exact, idempotent, export fichier, empreinte KO, snapshot restore, QA isolé) ; smoke delta=10 + 2e claim + export bloquant + restore « conforme » | Ledger étoiles R3/R4 | **Bloquant** : smoke CI goals 6–10 |
| **M1** | 45% | Kit DS `masterpiece/*` (Screen, SectionHeader+Lucide, MetricTile+SVG grad, HabitsHub, Sparkline, tokens) ; tab bar renforcée ; planches HTML 6×3 | 6 palettes thèmes existantes | Captures device à compléter |
| **M2** | 55% | MasterpieceCard points ; headers (partiel) | Accueil layout, chronos, quick actions | Multi-chronos E2E |
| **M3** | 50% | Hub Habitudes liste cartes Reanimated | 7 trackers logique métier | Pages tracker shell commun |
| **M4** | 50% | Section notes Journal MASTERPIECE | Semaine 7j, agrégats | Vue mois journal |
| **M5** | 55% | Historique points : tuiles SVG + sparkline | Bilan charts existants | Bilan wrapper DS |
| **M6** | 45% | QA restore isolé (hors BackupSettings) | Reset Paramètres | Purge RPG résiduelle |
| **M7** | 15% | Smoke 19 étapes ; **publish 1115 désactivé** sur branche 05 | — | Release après M1–M6 |

## M0 gate renforcé (détail)

| # | Assertion | Jest | Smoke |
|---|-----------|------|-------|
| 1 | Montant exact +10 `first_journal` | ✅ | delta=10 |
| 2 | 2e claim idempotent | ✅ | solde inchangé |
| 3 | Export échec UI = fail | empreinte KO ✅ | wait export obligatoire |
| 4 | Fichier .lqbackup + import valide | ✅ fs + import | — |
| 5 | Restore compare snapshot multi-champs | ✅ | message « conforme » + points |
| 6 | QA restore isolé | ✅ pas dans BackupSettings | bouton gate QA seul |
| 7 | Import standard | `importBackupPayload` ✅ | restauration fichier utilisateur : Jest (hors internalqa flag off) |

## Release

**Non publiée** sur `v1/lifestyle-05-masterpiece` (workflow publish exclu). Cible future : `v0.2.0-lifestyle.5-masterpiece-qa` vc **1115**.

## Captures

Store : `media/lifestyle-05-masterpiece-captures/theme-plates-reference.html` + artefacts smoke `12`–`17` post-CI.

## Checklist manuel

1. Attendre CI smoke M0.
2. Valider hub Habitudes + Objectifs refondus visuellement.
3. Ne pas installer release 1115 avant rapport M1–M6 > ~70% chaque.