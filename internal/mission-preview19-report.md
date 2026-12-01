---
cursor:
  subagentId: "bc-4e55cc25-60c0-5ee3-b6fd-f20ab3009d70"
---

# Checkpoint preview.19 QA

| Élément | Valeur |
|---------|--------|
| **Base feature** | `v1/10a-daily-experience` @ `b7f0f9ede79aae844cefcab87b6224e928b4790c` |
| **Branche QA** | `v1/qa-preview19-release` |
| **PR** | _(voir ci-dessous après ouverture)_ |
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
| Compétences | libellés FR des kinds (`passif`, `amélioration`, …) ; fond nœud pour traits sous texte |

Logique extraite dans `trackerMonthVisualsService.ts` (testable sous SQLite Node).

## Lot B — Progression

- `preview19MigrationQa` : base peuplée schéma **034** (or, éclats, dette, campagne, forge, skills, quête, combat) → export `0.2.0-preview.18-qa` → import, `migrate`, `PRAGMA foreign_key_check` vide, conservation vérifiée.

## Lot C — Android QA

- Workflow : branche `v1/qa-preview19-release`, `versionCode` **20**, `0.2.0-preview.19-qa`, APK `lifequest-preview19-qa.apk`, tag `v0.2.0-preview.19-qa`
- Cert attendue : `fac61745dc0903786fb9ede62a962b399f7348f0bb6f899b8332667591033b9c`

### APK (post-CI)

| Champ | Valeur |
|-------|--------|
| GHA run | _(compléter après workflow vert)_ |
| Release tag | `v0.2.0-preview.19-qa` |
| Release page | _(compléter)_ |
| APK URL | _(compléter)_ |
| APK size | _(compléter)_ |
| APK SHA-256 | _(compléter)_ |
| Cert SHA-256 (apksigner) | `fac61745dc0903786fb9ede62a962b399f7348f0bb6f899b8332667591033b9c` |

## Limites (honnête)

- Pas de validation visuelle Android sur appareil physique — signature / identité APK via GHA + `aapt` / `apksigner`
- Pas de merge `main`

## Checklist manuelle

1. Installer par-dessus preview.18 sans désinstaller
2. Sport : jour avec uniquement séance libre → vert, pas rouge
3. Sans écran : deux sessions le même jour → succès si une ≥ 15 min
4. Vape/Porn : annuler une session → pas de jour en rechute
5. Export / import backup après progression

## Fichiers principaux

- `trackerMonthVisualsService.ts`, `TrackerMonthCalendarSection.tsx`, `trackerDayDetailService.ts`
- `heroSkillTree.ts`, `HeroSkillTreeGrid.tsx`
- Tests : `preview19CalendarQa.test.ts`, `preview19MigrationQa.test.ts`
- CI : `.github/workflows/android-qa.yml`