# LIFESTYLE 05 — synthèse MASTERPIECE (M0 → M7 FINAL)

| | |
|--|--|
| PR | [#95](https://github.com/Srixtek/lifequest-renaissance/pull/95) (non mergée) |
| Branche | `v1/lifestyle-05-masterpiece` |
| **CI référence** | HEAD **`d2da32c`** (workflow : build + smoke seulement) · smoke vert @ **`69969b5`** [`49667751926`](https://github.com/Srixtek/lifequest-renaissance/actions/runs/49667751926) · APK SHA ref. `80c84269…` |
| **Phase E captures** | Store `comparatif-phase-a-d-69969b5.html` — validation propriétaire requise |
| **GitHub Release** | **Gelée** (`d2da32c` retire `v1/lifestyle-05-masterpiece` de `publish-internal-qa-release`) — Library `mission-lifestyle-05-no-release-until-screenshots.md` |
| Audit détaillé | [`internal/mission-lifestyle-05-masterpiece-final-audit.md`](./mission-lifestyle-05-masterpiece-final-audit.md) |

## M7 FINAL (audit · stabilisation · upgrade)

- Chronos **objectifs personnels** sur Accueil (`campPersonalChronoService`, `CampChronoSummaries`).
- Routines : pas de double validation (`completeRoutineStep` idempotent).
- Smoke CI : **install-over** M6-R APK 1122 → M7 1123 + suite M0.
- Tests `v1-lifestyle-05-m7.test.ts`.
- Rapports repo à jour (ce fichier + audit final).

## Jalons précédents (abrégé)

| Jalon | Release | vc |
|-------|---------|-----|
| M1 DS | masterpiece-qa | 1115 |
| M2 Accueil | m2-qa | 1116 |
| M3 Trackers | m3-qa | 1117 |
| M4 Journal | m4-qa | 1118 |
| M5 Bilan | m5-qa | 1120 |
| M6 Paramètres | m6-qa | 1121 |
| M6-R Habitudes | m6-r-qa | 1122 |

Release M6-R : SHA `c7a028f1fcecca763a99e93c1cbc975bf63e77d363926983f0fe10ee9d62844b` · CI `49579972060`.

## Captures

| Dossier | Contenu |
|---------|---------|
| `media/m7-final-qa/` (store projet) | upgrade before/after, onglets, M0 — à compléter post-install |
| Artefacts CI | `00-upgrade-before.png`, `00-upgrade-after.png` dans smoke job |

## M0

GOAL 1–10 inchangés (`scripts/android-internal-smoke.sh`). Gate export / reset / restore conservée.

## APK (artefacts CI uniquement — pas de nouvelle Release)

| Champ | Valeur |
|-------|--------|
| versionName | `0.2.0-lifestyle.5-masterpiece-final-qa` |
| versionCode | **1123** |
| SHA-256 (run `49667751926`, commit `69969b5`) | `80c8426938d3e9e07ae94116cab13671646cae91d47a5612e35fcea99cc6af54` |

Téléchargement : artefact **internal-qa-apk-&lt;run_id&gt;** du job build (pas de mise à jour des assets Release sans accord explicite).

Smoke : upgrade `GOAL U1` (install-over M6-R→M7) + goals 1–5 + M0 gate — run `49667751926`.

## Suite hors périmètre

Merge PR · branche `main` · boutique / notifs / widgets — sur validation utilisateur uniquement.