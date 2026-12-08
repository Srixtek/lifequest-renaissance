# LIFESTYLE 01 — Transition hors RPG (QA)

Miroir store : `/cursor/stores/bc-a1167d28-b363-45dd-81da-abe99d485f64/internal/mission-lifestyle-01-report.md`

## LOT 0 — Base & cartographie

| Élément | Valeur |
|---------|--------|
| Base vérifiée | `origin/v1/11f-personal-quests` @ `15ef3a1` |
| Branches / commits 11G-A | **Aucun** trouvé |
| Branche mission | `v1/lifestyle-01` |
| Cartographie | `/cursor/stores/bc-a1167d28-b363-45dd-81da-abe99d485f64/internal/rpg-lifestyle-dependency-cartography-v11f.md` |

## HEAD livraison

| | |
|--|--|
| PR | **#87** — `v1/lifestyle-01` (empilée sur #86) |
| HEAD | `2e25cd6` (feature `8ee044e` + correctifs CI publish) |
| Base | `v1/11f-personal-quests` @ `15ef3a1` |

## RPG retiré (UX)

- Onglets **Royaume** / **Héros** masqués ; routes `kingdom/*` → redirection Accueil.
- En-tête **Or / Éclats** et **GlobalRewardOverlay** désactivés en produit Lifestyle.
- Accueil : retrait scène Eloria / amélioration camp RPG ; libellés Lifestyle.
- Grille **Personnel** (habitudes) retirée de l’UI ; données historiques conservées en base.

## Lifestyle conservé

- **7 trackers** (Vape, Alcool, Sport, Proches, Sans écran, Pornographie, Divers) inchangés côté écrans dédiés.
- **Objectifs** : quotidien / hebdo / renouvelable / **personnels** (écran Objectifs).
- Chronos, journal, bilan, sauvegarde export/restore, 6 thèmes, safe areas.

## Navigation 5 onglets

Accueil · Habitudes · Objectifs · Journal · Bilan — Paramètres depuis Accueil. Deep link legacy `/(tabs)/goals` redirige vers Habitudes ou Objectifs.

## Découplage économie (LOT F)

- `EXPO_PUBLIC_LIFESTYLE_PRODUCT=1` en build : **aucun nouveau crédit** `wallet_ledger` depuis habitudes, paliers, quêtes.
- Tables RPG / ledgers **non supprimés** ; restore backup RPG possible.
- Jest : `EXPO_PUBLIC_LIFESTYLE_PRODUCT=0` + suites RPG UX archivées dans `jest.config.cjs`.

## Tests automatisés

| Gate | Résultat |
|------|----------|
| `npm run typecheck` | OK |
| Jest (`jest.config.cjs`) | **110** suites / **995** tests OK (33 suites acceptation RPG UX archivées) |
| `src/tests/v1-lifestyle-01.test.ts` | OK |

## Release Internal QA

| Champ | Valeur |
|-------|--------|
| Tag | `v0.2.0-lifestyle.1-qa` |
| versionName | `0.2.0-lifestyle.1-qa` |
| versionCode | **1107** |
| Package | `lifequest.renaissance.internalqa` |
| Signing | debug (`LIFEQUEST_RELEASE_SIGNING=debug`) |
| Upgrade | depuis `v0.2.0-11f-qa` (1106), même package |
| draft / prerelease | **false** / **false** |
| Taille APK | **111 053 533** octets (~106 MiB) |

| Lien | URL |
|------|-----|
| Release | https://github.com/Srixtek/lifequest-renaissance/releases/tag/v0.2.0-lifestyle.1-qa |
| APK direct | https://github.com/Srixtek/lifequest-renaissance/releases/download/v0.2.0-lifestyle.1-qa/lifequest-internalqa-v0.2.0-lifestyle.1-qa.apk |

**SHA-256 (curl release, 2026-12-08)** : `254feea8f5b51b6ca2ad3bd95de30d85dbcf658c162511404f8b5385adaecd8c`

**CI** : [Android Internal QA run #25](https://github.com/Srixtek/lifequest-renaissance/actions/runs/48048544667) — **succès** sur `2e25cd6` (build + smoke emulator + publish).

## Checklist test manuel (utilisateur)

| # | Scénario | Attendu |
|---|----------|---------|
| 1 | Upgrade APK 11f-qa → lifestyle.1-qa | Sans désinstall ; données intactes |
| 2 | 5 onglets visibles | Pas Royaume/Héros ; pas de puce or |
| 3 | 7 habitudes | Trackers OK, paliers sans crédit or |
| 4 | Objectifs perso | Créer, chrono, claim sans gain or |
| 5 | Export / restore `.lqbackup` | Définitions + historique perso |
| 6 | Bilan | Stats vie réelle, pas stats RPG |
| 7 | Recovery bloqué | Pas d’écriture métier si `recoveryBlocked` |
| 8 | 6 thèmes, 320 dp | Lisible |

## Réserves

- Upgrade device réel non exécuté sur VM (pas d’émulateur local).
- Suites Jest RPG/économie historiques **exclues** (liste `jest.config.cjs`) — intégrité Lifestyle couverte par `v1-lifestyle-01` + suites 11F existantes.
- **Lifestyle 02** : hors périmètre.