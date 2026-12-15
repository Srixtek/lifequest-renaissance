# LIFESTYLE 05 — synthèse MASTERPIECE (M0 → M7 FINAL)

| | |
|--|--|
| PR | [#95](https://github.com/Srixtek/lifequest-renaissance/pull/95) (non mergée) |
| Branche | `v1/lifestyle-05-masterpiece` |
| **Release finale** | HEAD **`06f4508`** (M7 `fe7bd31`) · `v0.2.0-lifestyle.5-masterpiece-final-qa` · **vc 1123** · CI [`49622434338`](https://github.com/Srixtek/lifequest-renaissance/actions/runs/49622434338) ✅ |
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

## APK M7 FINAL (vc 1123)

[lifequest-internalqa-v0.2.0-lifestyle.5-masterpiece-final-qa.apk](https://github.com/Srixtek/lifequest-renaissance/releases/download/v0.2.0-lifestyle.5-masterpiece-final-qa/lifequest-internalqa-v0.2.0-lifestyle.5-masterpiece-final-qa.apk)

**SHA-256:** `7c3b8d819779ce2c736d0eaa6c2e4ee2b0c05f532f6de5824d32845232982b0d`

Smoke : upgrade `GOAL U1` (install-over M6-R→M7) + M0 GOAL 1–10 — run `49622434338`.

## Suite hors périmètre

Merge PR · branche `main` · boutique / notifs / widgets — sur validation utilisateur uniquement.