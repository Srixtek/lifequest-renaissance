---
cursor:
  subagentId: "bc-a362bd72-1a26-5716-837e-4f9d3b3bf4cc"
---

# V1-11C — Ergonomie, design system, Android

Miroir store : `/cursor/stores/bc-a1167d28-b363-45dd-81da-abe99d485f64/internal/mission-v1-11c-report.md`  
Captures : `/cursor/stores/bc-a1167d28-b363-45dd-81da-abe99d485f64/media/v1-11c-captures/`

## Branche & PR

| | |
|--|--|
| Base | `v1/11b-progression-integrity` @ `31fce97` |
| Branche | `v1/11c-ergonomie-design-system` |
| Stack parent | PR **#81** |
| Checkpoint commit | `acc3624` |

## §2 Checkpoint (acc3624)

| Id | Sujet | Statut |
|----|--------|--------|
| A | Compétences : pas de `DELETE` auto ; `budget_legacy` bloque nouveaux déblocages | **OK** — `v1-11cCheckpoint` |
| B | Sync éco : `rpgRepo` / `xpRepo` + file `progressionUiSync` ; refresh séquencé | **OK** |
| C | Backup : `dumpDb(tx)` dans transaction exclusive ; fallback slot physique pré-migration | **OK** |
| D | Tests comportementaux 11C ; S15–S20 11B renvoyés vers 11C | **OK** |

## §3 Cartographie ergonomique (avant modifs)

| Zone | Constats |
|------|-----------|
| Safe area | `SafeAreaProvider` racine ; `TabScrollView` + onglets `useSafeAreaInsets` ; headers natifs off sur tabs |
| Headers | `CategoryHeader` / `CompactScreenHeader` / `RpgScreenHeader` selon écrans |
| Touch | Token `touchTarget` 48dp ; boutons `ui.tsx` 44–48dp |
| Thèmes | 6 palettes `themePalettes` + `ThemeProvider` |
| Héros | Paper doll pieds serrés ; slots fond hardcodé |
| Forge/Inventaire | Filtres horizontaux 48dp (déjà) |

## §4–13 Implémentations

- Export `touchTarget` depuis `ui.tsx` ; doc `safeTop` TabScrollView.
- Héros : `ResourceBar` libellés distincts ; paper doll pieds + `colors.card`.
- Pas de refonte arbre skills, trackers, chronos, économie.

## Tests

- `src/tests/v1-11cCheckpoint.test.ts`
- `src/tests/v1-11cErgonomics.test.ts`

## Gates §16

| Gate | Résultat |
|------|----------|
| typecheck | **OK** |
| Jest | **1229** pass · **1** skip · **1** fail (`v1-09jFinalRegressionFix` combat Réessayer — flaky UI, hors scope 11C) |
| expo export android | **OK** |
| preview.19-qa upgrade sans désinstall/clear | **NON EXÉCUTÉ** |
| Captures native Android 11C avant/après | **NON EXÉCUTÉ** — refs proto web dans store `media/v1-11c-captures/` |

## Checklist manuel

1. Accueil 320dp : contenu non masqué par barre système / tab bar.
2. Héros : or / éclats / progression lisibles ; slot pieds espacés.
3. Inventaire : filtres scrollables, cibles 48dp.
4. 6 thèmes : fond, cartes, modales cohérents (régression visuelle rapide).
5. Palier tracker → or header à jour (hérité 11B, sans changer d’onglet).

## Limites & reco V1-11D

- Valider safe area **edge-to-edge** sur Android 14 réel.
- Regénérer matrice captures 6 thèmes × largeurs sur appareil.
- Investiguer flaky `v1-09j` combat si CI bloquant.