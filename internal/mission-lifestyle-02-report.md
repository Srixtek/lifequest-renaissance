# LIFESTYLE 02 — Points motivation & Accueil

Miroir store : `/cursor/stores/bc-a1167d28-b363-45dd-81da-abe99d485f64/internal/mission-lifestyle-02-report.md`

## HEAD / PR

| | |
|--|--|
| Branche | `v1/lifestyle-02` |
| HEAD | `24e742dddeb1c9c5d697316d70221c264b145333` (feature `b5e79f5`) |
| PR | **#88** (empilée sur **#87**, base `v1/lifestyle-01` @ `c56ab08`) |

## Livré

- **Ledger** `lifestyle_points_ledger` (migration **38**) : append-only, idempotence, barème v1, compensation liée.
- **Crédits** sur actions réelles, bonus missions, objectifs perso / renouvelables — **aucun crédit wallet** nouveau.
- **UI** : en-tête ★ points, overlay +N, écran `points/history`.
- **Accueil** : date du jour, chronos étendus, missions du jour ouvertes par défaut.
- **LOT 0** : seed internal QA sans RPG ; `recoveryBlocked` avant seed ; tests `v1-lifestyle-02`.

## Tests automatisés (CI run #27 @ `24e742d`, feature `b5e79f5`)

| Gate | Résultat |
|------|----------|
| `typecheck` | **OK** |
| Jest (défaut) | **OK** |
| Jest `v1-lifestyle-02` (`JEST_LIFESTYLE_PRODUCT=1`) | **7/7 OK** |
| Build APK internalqa | **OK** |
| Emulator smoke | **OK** (GOAL-1…4 PASS) |
| Publish release | **OK** |

## Release Internal QA

| Champ | Valeur |
|-------|--------|
| Tag | `v0.2.0-lifestyle.2-qa` |
| versionName | `0.2.0-lifestyle.2-qa` |
| versionCode | **1108** |
| Package | `lifequest.renaissance.internalqa` |
| draft / prerelease | **false** / **false** |
| Taille APK | **111 082 809** octets (~106 MiB) |

| Lien | URL |
|------|-----|
| Release | https://github.com/Srixtek/lifequest-renaissance/releases/tag/v0.2.0-lifestyle.2-qa |
| APK direct | https://github.com/Srixtek/lifequest-renaissance/releases/download/v0.2.0-lifestyle.2-qa/lifequest-internalqa-v0.2.0-lifestyle.2-qa.apk |

**SHA-256 (curl release, 8 déc. 2026 heure Paris, run #27)** : `de44a4238648fb4190acac028ee365ea2ec512ebbca26a7adfa5cb8b257e0b5d`

**CI** : [Android Internal QA run #27](https://github.com/Srixtek/lifequest-renaissance/actions/runs/48065593566) — **succès** (build + smoke + publish). Run #26 @ `b5e79f5` : premier publish identique.

## Captures Android (émulateur CI)

Dépôt : `media/lifestyle-02-captures/` — store : `/cursor/stores/bc-a1167d28-b363-45dd-81da-abe99d485f64/media/lifestyle-02-captures/`

## Checklist test manuel (utilisateur)

| # | Scénario | Attendu |
|---|----------|---------|
| 1 | Upgrade lifestyle.1-qa → lifestyle.2-qa | Sans désinstall ; points à 0 si aucune action nouvelle |
| 2 | Sport confirmé | +6 points ; pas d’or |
| 3 | Mission jour + preuve | Base + bonus (ex. 6+6) |
| 4 | Objectif perso | 4 / 8 / 12 selon difficulté |
| 5 | Correction activité | Ligne compensation négative |
| 6 | Tap ★ | Historique |
| 7 | Accueil | Date, chronos, 7 habitudes, missions |
| 8 | Recovery bloqué | Pas d’écriture métier |

## Réserves

- Upgrade device réel non exécuté sur VM agent (smoke émulateur CI uniquement).
- Feedback points porno chrono : à valider visuellement si besoin (pattern vape en place).