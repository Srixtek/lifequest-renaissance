# LIFESTYLE 05 MASTERPIECE — Rapport checkpoints

> Dernière mission livrée : **M4 Journal** (vc **1118** après CI verte).

### CI M4 (en cours)

- Code M4 : `43cc9af`. Correctifs CI/smoke : `07270c2`.
- Build OK sur `0e6f212` ; smoke M0 journal en cours de stabilisation (modale + saisie émulateur).
- Release cible `v0.2.0-lifestyle.5-masterpiece-m4-qa` vc **1118** après run CI verte complète.

| | |
|--|--|
| Branche | `v1/lifestyle-05-masterpiece` |
| PR | [**#95**](https://github.com/Srixtek/lifequest-renaissance/pull/95) |

## M4 — Journal & calendriers

- Calendrier commun `masterpiece/calendar/*` (semaine lun–dim, mois, légende, navigation).
- `app/(tabs)/journal.tsx` refondu : vue semaine/mois, résumé jour, `JournalTimeline`, filtres panneau, notes modale (`lifestyle-journal-*` smoke M0).
- `journalProjection.ts` + agrégation intervalle ; `JournalWeekGlance` sur Accueil (section bilan).
- Tests `v1-lifestyle-05-m4-journal.test.ts`.

## Jalons précédents

| Jalon | Release | vc |
|-------|---------|-----|
| M3 Trackers | `v0.2.0-lifestyle.5-masterpiece-m3-qa` | 1117 |
| M2 Accueil | `v0.2.0-lifestyle.5-masterpiece-m2-qa` | 1116 |
| M1 DS | `v0.2.0-lifestyle.5-masterpiece-qa` | 1115 |

## Suite

**M5** Bilan — hors périmètre M4.