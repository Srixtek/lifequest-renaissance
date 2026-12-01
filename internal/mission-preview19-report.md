---
cursor:
  subagentId: "bc-4e55cc25-60c0-5ee3-b6fd-f20ab3009d70"
---

# Checkpoint preview.19 QA

| Élément | Valeur |
|---------|--------|
| **Base feature** | `v1/10a-daily-experience` @ `b7f0f9ede79aae844cefcab87b6224e928b4790c` |
| **Branche QA** | `v1/qa-preview19-release` |
| **Compile APK (GHA)** | `3327e1b18814f13b96d78035d2a03b4393452d52` |
| **PR** | [#68](https://github.com/Srixtek/lifequest-renaissance/pull/68) → base `v1/qa-preview18-release` (chaîne #67 V1-10A) |
| **Tests** | **970** pass, **1** skip (`vapeTrackerUi`) |
| **Gates** | `typecheck` OK · `jest --runInBand` OK · `expo export --platform android` OK |
| **Migration** | max **034** |

## Lot A — Calendriers & détail jour

| Domaine | Correctif |
|---------|-----------|
| `sportMonthVisuals` | `outcome='free'` compte comme activité positive (plus d’échec sur jour 100 % libre) |
| `screenFreeMonthVisuals` | agrégation déterministe (`ended_utc` + `id`) ; succès ≥ 15 min prime sur partiel |
| Vape/Porn calendrier | sessions `voided` ignorées ; jour sans événement reste neutre |
| Détail sans écran | distinction « validée (<15 min, sans récompense) » vs « interrompue » |
| Compétences | libellés FR des kinds ; fond nœuds pour lisibilité des traits |

Logique : `trackerMonthVisualsService.ts` + wrappers UI.

## Lot B — Progression

- `preview19MigrationQa` : base peuplée **034** → export `0.2.0-preview.18-qa` → import, FK vide, or / éclats / campagne / dette / forge / skills conservés.

## Lot C — Android QA

| Champ | Valeur |
|-------|--------|
| GHA run (vert) | https://github.com/Srixtek/lifequest-renaissance/actions/runs/46749209619 |
| Release tag | `v0.2.0-preview.19-qa` |
| Release page | https://github.com/Srixtek/lifequest-renaissance/releases/tag/v0.2.0-preview.19-qa |
| APK URL | https://github.com/Srixtek/lifequest-renaissance/releases/download/v0.2.0-preview.19-qa/lifequest-preview19-qa.apk |
| APK size | 108 726 219 o |
| APK SHA-256 | `69ea0bf659ca947789b1579325787cdad077e317f35369fd07bd960cd528519a` |
| Cert SHA-256 (apksigner) | `fac61745dc0903786fb9ede62a962b399f7348f0bb6f899b8332667591033b9c` |
| aapt | `lifequest.renaissance.qa` · versionCode **20** · versionName **0.2.0-preview.19-qa** |

## Limites (honnête)

- Pas de validation visuelle Android sur appareil physique
- Pas de merge `main`

## Checklist manuelle

1. Installer par-dessus preview.18 sans désinstaller
2. Sport : jour avec uniquement séance libre → vert
3. Sans écran : deux sessions → succès si une ≥ 15 min
4. Vape/Porn : annulation sans jour rouge
5. Export / import backup après progression

## Fichiers principaux

- `trackerMonthVisualsService.ts`, `TrackerMonthCalendarSection.tsx`, `trackerDayDetailService.ts`
- `heroSkillTree.ts`, `HeroSkillTreeGrid.tsx`
- Tests : `preview19CalendarQa.test.ts`, `preview19MigrationQa.test.ts`
- CI : `.github/workflows/android-qa.yml`