---
cursor:
  subagentId: "bc-7cfc2224-ab56-5ec9-860c-694a9461f268"
---

# Checkpoint preview.16 QA

| Élément | Valeur |
|---------|--------|
| **Base** | `v1/07c-eloria-campaign` @ `ffbadb7d370a493e943e1eb9c5deecf33b4481c8` |
| **Branche QA** | `v1/qa-preview16-release` |
| **Cible PR** | `v1/07c-eloria-campaign` |
| **Tests** | **761** pass, **1** skip (`vapeTrackerUi` — bouton au plafond palier vape) |
| **Build** | `typecheck` OK · `expo export --platform android` OK · migration max **031** |

## Lot A — Intégrité économie / forge / alcool

| Domaine | Correctif |
|---------|-----------|
| `economyCompensationService` | Plafond cumulé sur bonus hebdo : `SUM(gross_gold)` par instance ≤ bonus initial payé |
| `forgeEquipmentService` | `confirmForgeUpgrade(db, catalogId, expectedCurrentLevel)` — mismatch sans dépense, anti double-clic |
| `ForgeEquipmentPanel` | Passe `r.upgradeLevel` à la confirmation |
| `alcoholAbstinenceService` | Paliers rétro : `duration_sec` persisté prioritaire sur sessions closes |
| `alcoholTrackerService` | Jour zéro rétro sans or si palier abstinence déjà payé sur ce jour |

## Lot B — Campagne

- Tests : palier 9 non-boss / 10 boss, `firstWinGold` affiché sans or à la victoire, déblocage 11 après palier 10 via service
- Simulations moteur : paliers **1, 10, 20, 40, 60, 80, 90, 100** (victoire exigée **1** et **10** ; traces + tours pour les autres)

## Lot C — Validation

- Smoke §11 (`preview16HabitSmoke`) : overlay global, schéma ≥ 031, FK, tables compensation
- Migration réelle **028** rempli → `migrate()` → **031**, puis `recordStageOutcome` palier 10 → unlock **11**, backup `0.2.0-preview.16-qa`

## Lot D — APK

- Workflow `.github/workflows/android-qa.yml` : branche `v1/qa-preview16-release`, `versionCode` **17**, tag **`v0.2.0-preview.16-qa`**
- Cert attendue : `fac61745dc0903786fb9ede62a962b399f7348f0bb6f899b8332667591033b9c`
- APK : https://github.com/Srixtek/lifequest-renaissance/releases/download/v0.2.0-preview.16-qa/lifequest-preview16-qa.apk
- APK SHA-256 : `b772ce01a43dc2a0fe075d7cc9fcb4f907baa7ac133fdd1d0fc638c4f1035f6c`
- Workflow : https://github.com/Srixtek/lifequest-renaissance/actions/runs/46420777499 (success)
- Cert APK SHA-256 vérifié : `fac61745dc0903786fb9ede62a962b399f7348f0bb6f899b8332667591033b9c` · versionCode **17**

## Checklist manuelle

1. Forge équipement : confirmer +1 avec niveau affiché ; double clic ne consomme qu’un niveau
2. Hebdo : annuler 3 preuves (ordres différents) — compensation hebdo ≤ bonus initial
3. Alcool : conso rétro clôture au bon instant ; jour zéro sans double or si palier déjà pris
4. Campagne : victoire palier 10 → palier 11 ; pas d’or combat
5. Sauvegarde : export/import après migration 031

## Fichiers principaux

- Services : `economyCompensationService.ts`, `forgeEquipmentService.ts`, `alcoholAbstinenceService.ts`, `alcoholTrackerService.ts`, `alcoholAbstinenceRepo.ts`
- Tests : `preview16*Qa.test.ts` (6 fichiers)
- CI : `.github/workflows/android-qa.yml`