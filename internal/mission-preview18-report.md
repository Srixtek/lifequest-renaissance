---
cursor:
  subagentId: "bc-b1a984c1-6e12-58a1-9a0a-e5b472e80576"
---

# Checkpoint preview.18 QA

| Élément | Valeur |
|---------|--------|
| **Base** | `v1/09k-r-economy-safety` @ `ba50a0a6bad374729ccedc3bb8e79e7f2d0f1612` |
| **Branche QA** | `v1/qa-preview18-release` |
| **Compile APK (GHA)** | `1da076bcd10ea1af4e39699fd404e503bd76b45f` |
| **Cible PR** | `v1/09k-r-economy-safety` (empilée sur #64) |
| **Tests** | **932** pass, **1** skip (`vapeTrackerUi`) |
| **Gates** | `typecheck` OK · `jest --runInBand` OK · `expo export --platform android` OK |
| **Migration** | max **034** |

## Lot A — Économie (claim renouvelable)

| Domaine | Correctif |
|---------|-----------|
| `renewableQuestService` | Réclamation : `gold` / toast = **net** ; `grossGold` / `debtSettled` exposés ; bonus mission du jour via `creditQuestBonusDetailed` |
| `realActionRewardPolicy` | `formatRenewableClaimMessage` (indication dette absorbée) |
| `DailyQuestsBlock` | Message réclamation + overlay récompense avec détail dette |
| `OtherRenewableQuestsBlock` | `notifyChronoGoldClaim` avec brut/dette |
| Tests | `preview18EconomyQa` : claim legacy sous dette, bonus daily, compensation idempotente, revente forge hors plafond habit |

## Lot B — Progression

- `preview18MigrationQa` : fixture schéma **031** (état représentatif preview.17 + dette) → `migrate()` → **034**, forge, export `0.2.0-preview.17-qa`, import, FK vide, or / shards / campagne / dette conservés

## Lot C — Android QA

- Workflow : branche `v1/qa-preview18-release`, `versionCode` **19**, `0.2.0-preview.18-qa`, APK `lifequest-preview18-qa.apk`, tag `v0.2.0-preview.18-qa`
- Cert attendue : `fac61745dc0903786fb9ede62a962b399f7348f0bb6f899b8332667591033b9c` (identique preview.17, upgrade sans désinstallation)
- CI Gradle : `scripts/prepare-rn-gradle-ci.sh` (warm-up `foojay-resolver-convention`) + retries `assembleRelease` — corrige l’échec GHA #46668801860 (plugin portal flaky)

### APK (post-CI)

| Champ | Valeur |
|-------|--------|
| GHA run (vert) | https://github.com/Srixtek/lifequest-renaissance/actions/runs/46669737380 |
| Release tag | `v0.2.0-preview.18-qa` |
| Release page | https://github.com/Srixtek/lifequest-renaissance/releases/tag/v0.2.0-preview.18-qa |
| APK URL | https://github.com/Srixtek/lifequest-renaissance/releases/download/v0.2.0-preview.18-qa/lifequest-preview18-qa.apk |
| APK size | 108 681 551 o |
| APK SHA-256 | `23389c62abb654063264aab7ba8074aa980867071f5c17f0c1988fd8b488109b` |
| Cert SHA-256 (apksigner) | `fac61745dc0903786fb9ede62a962b399f7348f0bb6f899b8332667591033b9c` |
| aapt (GHA) | `lifequest.renaissance.qa` · versionCode **19** · versionName **0.2.0-preview.18-qa** |

## Limites (honnête)

- Pas de validation visuelle Android sur appareil physique dans cet environnement — signature / identité APK via GHA + `aapt` / `apksigner`
- Pas de V1-10, pas de changement d’`applicationId` production

## Checklist manuelle

1. Installer par-dessus preview.17 (même certificat) sans désinstaller
2. Réclamer une mission du jour avec dette ouverte → message **net** + mention dette ; overlay cohérent
3. Réclamer une quête carnet (legacy) sous dette → 0 or crédité, dette diminuée
4. Export / import après progression forge (migration 031+)
5. Revente forge : or crédité sans grignoter le « reste du jour » des habitudes

## Fichiers principaux

- Économie : `renewableQuestService.ts`, `realActionRewardPolicy.ts`, `DailyQuestsBlock.tsx`, `OtherRenewableQuestsBlock.tsx`
- Tests : `preview18EconomyQa.test.ts`, `preview18MigrationQa.test.ts`
- CI : `.github/workflows/android-qa.yml`