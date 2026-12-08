# LIFESTYLE 02 — Points motivation & Accueil

Miroir store : `/cursor/stores/bc-a1167d28-b363-45dd-81da-abe99d485f64/internal/mission-lifestyle-02-report.md`

## HEAD / PR

| | |
|--|--|
| Branche | `v1/lifestyle-02` |
| Base | `v1/lifestyle-01` @ `c56ab08` |
| PR | Empilée sur **#87** (à publier) |

## Livré

- **Ledger** `lifestyle_points_ledger` (migration **38**) : append-only, idempotence, barème v1, compensation liée.
- **Crédits** sur actions réelles (`creditRealActionBase`), bonus missions, objectifs perso, quêtes renouvelables — **aucun crédit wallet** nouveau.
- **UI** : en-tête ★ points (`TabLifestyleTitleBar`), overlay +N, écran `points/history`.
- **Accueil** : date du jour, chronos étendus (`challenge_sessions` running + trackers), missions du jour ouvertes par défaut.
- **LOT 0** : seed internal QA sans RPG ; `recoveryBlocked` avant seed ; tests `v1-lifestyle-02` avec `JEST_LIFESTYLE_PRODUCT=1`.
- **Release CI** : `0.2.0-lifestyle.2-qa`, versionCode **1108**, workflow `android-internal-qa.yml`.

## Tests

| Gate | Résultat (VM) |
|------|----------------|
| `npm run typecheck` | OK |
| Jest (défaut) | 110 suites / 995 tests OK ; `v1-lifestyle-02` skippé sans `JEST_LIFESTYLE_PRODUCT=1` |
| Jest lifestyle-02 | 7 tests OK avec `JEST_LIFESTYLE_PRODUCT=1` |

## Checklist manuelle

| # | Scénario | Attendu |
|---|----------|---------|
| 1 | Upgrade lifestyle.1 → lifestyle.2 | Même package ; total points **0** si aucune action |
| 2 | Sport confirmé | +6 points ; pas d’or |
| 3 | Mission jour + preuve | Base + bonus mission (ex. 6+6) |
| 4 | Objectif perso validé | 4 / 8 / 12 selon difficulté |
| 5 | Correction activité | Ligne compensation négative ; pas de perte silencieuse |
| 6 | Tap ★ en-tête | Historique total / jour / semaine |
| 7 | Accueil | Date, chronos actifs (tous types), 7 habitudes, missions |
| 8 | Recovery bloqué | Pas de seed ni écriture métier |

## Release

| Champ | Valeur prévue |
|-------|----------------|
| Tag | `v0.2.0-lifestyle.2-qa` |
| versionCode | **1108** |
| APK | `lifequest-internalqa-v0.2.0-lifestyle.2-qa.apk` |
| prerelease | **false** |

SHA-256 : à renseigner après CI publish sur `v1/lifestyle-02`.

## Réserves

- Émulateur / APK non exécutés sur cette VM (CI post-push).
- Pornographie chrono : feedback points à aligner sur le même pattern que vape si besoin QA visuel.