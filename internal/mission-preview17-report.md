---
cursor:
  subagentId: "bc-57435459-b35d-505a-8735-2e7f4408b5fc"
---

# Checkpoint preview.17 QA

| Élément | Valeur |
|---------|--------|
| **Base** | `v1/08d-art-of-eloria` @ `8fe51bd23960f9cf3cd6970f7b23d83edb7ad7f7` |
| **Branche QA** | `v1/qa-preview17-release` |
| **Cible PR** | `v1/08d-art-of-eloria` |
| **Tests** | **797** pass, **1** skip (`vapeTrackerUi` — palier vape) |
| **Gates** | `typecheck` OK · `jest --runInBand` OK · `expo export --platform android` OK |
| **Migration** | max **034** |

## Lot A — Correctifs bloquants

| Domaine | Correctif |
|---------|-----------|
| `combatEngine` | `applyBracePenetration` : pénération rétablit les dégâts face au **brace** (facteur effectif entre `ENEMY_BRACE_DAMAGE_FACTOR` et 1) |
| `combatEngine` | **Potion guard** : effet limité au tour de consommation (`potionGuardTurns` non prolongé) |
| `forgeEquipmentService` | Revente / upgrade : validation **cycle d'acquisition**, niveau, prix ledger 50 % ; messages sans ID technique |
| `ForgeEquipmentPanel` | Brassage potions : confirmation + **nonce stable** (anti double-clic) |
| `potionService` | Idempotence : détection clé ledger **avant** contrôle de solde or |
| `HeroInventairePanel` + `character.tsx` | Revente en 2 temps avec prix **ledger** |
| `eloriaFeedback` | `playsInSilentMode: false` (respect mode silencieux) |
| `heroSkillService` | Double clic déblocage → succès idempotent si déjà acquise |

## Lot B — Équilibrage campagne

- `campaignBalanceSim` : équipement forge accessible au palier, potions soin (3/combat), ultimes si jauge pleine

## Lot C — Migration / validation

- `preview17MigrationQa` : fixture schéma **031** rempli → `migrate()` → **034**, forge + upgrade, export backup `0.2.0-preview.16-qa`, import, FK vide, slots head/feet, progression conservée

## Lot D — Android QA

- Workflow : branche `v1/qa-preview17-release`, `versionCode` **18**, `0.2.0-preview.17-qa`, APK `lifequest-preview17-qa.apk`
- Cert attendue : `fac61745dc0903786fb9ede62a962b399f7348f0bb6f899b8332667591033b9c`
- **APK / GHA** : à renseigner après CI verte (voir section ci-dessous)

### APK (post-CI)

| Champ | Valeur |
|-------|--------|
| GHA run | https://github.com/Srixtek/lifequest-renaissance/actions/runs/46453730130 |
| Release tag | `v0.2.0-preview.17-qa` |
| APK URL | https://github.com/Srixtek/lifequest-renaissance/releases/download/v0.2.0-preview.17-qa/lifequest-preview17-qa.apk |
| APK SHA-256 | `e85e94ab8fb053fadae6a9c6fbcd185dba1fc1026a05e7280b732382a6445512` |
| Cert SHA-256 (apksigner) | `fac61745dc0903786fb9ede62a962b399f7348f0bb6f899b8332667591033b9c` |

## Limites art (honnête)

- Portraits / combattants / équipement : placeholders **Kenney CC0** + compositions React (`HeroPortraitArt`, `CombatFighterArt`, `EquipmentItemArt`)
- Pas de pipeline spritesheet Eloria dédié sur ce checkpoint ; l’intent **08D** pose le registre d’assets, pas une refonte graphique complète
- Captures appareil **360/412** : non réalisées sur cet agent (environnement sans device Android physique) — validation APK via GHA + `aapt`/`apksigner`

## Checklist manuelle

1. Forge : brasser chaque potion → confirmer → double clic Confirmer ne débite qu’une fois
2. Héros : vendre avec confirmation ; re-forger le même objet invalide une confirmation de revente en attente
3. Combat : potion protection atténue les dégâts **ce tour seulement**
4. Compétences : double validation du même nœud
5. Paramètres : sons désactivés + mode silencieux système → pas de forçage audio
6. Sauvegarde : export/import après progression forge (migration 031+)

## Fichiers principaux

- Moteur : `src/domain/combat/combatEngine.ts`, `campaignBalanceSim.ts`
- Forge / potions : `forgeEquipmentService.ts`, `potionService.ts`, `ForgeEquipmentPanel.tsx`, `HeroInventairePanel.tsx`, `app/(tabs)/character.tsx`
- Feedback : `eloriaFeedback.ts`, `heroSkillService.ts`
- Tests : `preview17Qa.test.ts`, `preview17MigrationQa.test.ts`
- CI : `.github/workflows/android-qa.yml`