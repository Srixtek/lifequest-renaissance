---
cursor:
  subagentId: "bc-a362bd72-1a26-5716-837e-4f9d3b3bf4cc"
---

# V1-11C-R — Ergonomie visible, backup physique, gates

Miroir store : `/cursor/stores/bc-a1167d28-b363-45dd-81da-abe99d485f64/internal/mission-v1-11c-r-report.md`  
Captures : `/cursor/stores/bc-a1167d28-b363-45dd-81da-abe99d485f64/media/v1-11c-captures/`

## Branche & PR

| | |
|--|--|
| Branche | `v1/11c-ergonomie-design-system` |
| PR | **#83** (stack sur #81) |
| Checkpoint 11C | `acc3624` |
| Base 11C-R | `300f965` |
| HEAD (après push) | voir `git rev-parse HEAD` sur la branche |

## Résumé

- **Implémenté** : sauvegarde physique prémigration (noms uniques + vérifs), blocage bootstrap si journal corrompu, safe area **comportement** (`TabWalletTitleBar` + `settings` `safeTop`), chips or/éclats 48dp, `btnText` → `colors.ink`, calendrier vape repliable (densité), tests rendu safe area, fix combat Jest (sync éco vs mock `getDb`), séquence `refresh` / `refreshEconomy`.
- **Vérifié** : gates typecheck, Jest 1234 pass / 1 skip, `npx expo export --platform android`.
- **Non exécuté** : preview.19 upgrade QA, APK perso, validation safe area **native** Android ; matrice captures 6 thèmes × largeurs (harness `visual-qa-ready` timeout web).

---

## A. Sauvegarde physique prémigration — **Implémenté**

| Fichier | Changement |
|---------|------------|
| `physicalDbBackupService.ts` | `createPhysicalDbSnapshot` : fichier `lifequest-premigration-{iso}.db`, pas d’écrasement ; `integrity_check` + `foreign_key_check` ; métadonnées `PhysicalSnapshotResult`. |
| `autoBackupService.ts` | Slot physique enregistré seulement si `integrityOk` ; détails dans `dataSha256` (schema, fk, integrity). |

Fallback ZIP inchangé ; copie physique distincte du `.lqbackup`.

---

## B. Récupération au démarrage — **Implémenté**

`appStore.ts` : si `restoreResume.corruptJournal` → `recoveryBlocked: true`, `recoveryMessage`, **return** avant reconcile / projections / auto-backup / `refresh()`.

Test unitaire dédié : **Non** (couvert indirectement par `v1-11aBackupIntegrity` sur `corruptJournal` ; pas de test store bootstrap dans ce lot).

---

## C. Sync économique — **Implémenté / Vérifié**

- File `progressionUiSync` + `economyRefreshSeq` sur `refresh()` et `refreshEconomy()`.
- Test **B3** : `refresh()` lent ignoré si `refreshEconomy()` plus récent après écritures or.
- Test **B2** : concurrence `refreshEconomy`.

---

## D. Test combat — **Vérifié (fix)**

`v1-09jFinalRegressionFix.test.tsx` : `registerProgressionEconomySync(() => Promise.resolve())` + `mockDbLoadAttempts = 0` après seed pour que le compteur `getDb` ne soit pas consommé par `addGold` / sync.

Cause : `requestProgressionEconomySync` pendant `beforeEach` incrémentait le mock avant l’écran « Réessayer ».

---

## Safe area — matrice (comportement)

| Écran / zone | Header | Inset top | Inset bas | Responsable |
|--------------|--------|-----------|-----------|-------------|
| Accueil `camp` | Aucun natif (tabs `headerShown: false`) | `TabScrollView safeTop` | `TabScrollView` + tab bar `_layout` | **Modifié 11C-R** |
| Paramètres `settings` | Stack sans header custom | `TabScrollView safeTop` | scroll bottom pad | **Modifié 11C-R** |
| Quêtes / Bilan / Héros / Royaume | `TabWalletTitleBar` | `useSafeAreaInsets` dans barre | scroll + tab bar | **Modifié 11C-R** (paddingTop barre) |
| Onglets (barre) | — | — | `useSafeAreaInsets` + `tabBarHideOnKeyboard` | **Déjà existant** |
| Modales / stack poussés | Expo header selon route | variable | variable | **Déjà existant** (pas audit exhaustif 11C-R) |

Règle : **pas** `safeTop` sur écrans qui ont déjà `TabWalletTitleBar` (évite double inset).

Tests : `v1-11cErgonomicsRender.test.tsx` (paddingTop ≥ 44 sur mocks) + `v1-11cErgonomics.test.ts` (structure).

---

## Design system — **Implémenté (ciblée)**

| Élément | Statut |
|---------|--------|
| `touchTarget` export `ui.tsx` | Déjà 11C |
| Boutons primaires `minHeight: 48` | Déjà |
| `btnText` couleur | **→ `colors.ink`** (thèmes) |
| `TabWalletTitleBar` chips or/éclats | **`minHeight: 48`**, `testID` |
| `Screen` | `testID="lq-screen"` pour tests |

Pas de lib parallèle ; pas refonte modales / empty states globale (hors scope).

---

## Six thèmes — **Partiel**

| Écran | Correct | Modifié 11C-R | Non vérifié capture |
|-------|---------|---------------|---------------------|
| Accueil | tokens | `safeTop` | 6 thèmes |
| Paramètres | tokens | `safeTop` | 6 thèmes |
| Héros | `ResourceBar` / paper doll 11C | barre wallet | 6 thèmes |
| Forge / inventaire | filtres 48dp | — | 6 thèmes |
| Habitudes | — | — | 6 thèmes |
| Sauvegardes | — | — | 6 thèmes |

Persistance thème : `themeStore.hydrate()` au bootstrap — **Déjà existant**.

Corrections hardcoded type A : `btnText`, slots héros `colors.card` (11C). Illustrations art (C) : inchangé.

---

## Densité trackers — **Implémenté (vape)**

`VapeTracker.tsx` : grille calendrier mensuelle dans `CollapsibleSection` `defaultOpen={false}` — titre / valeur / action visibles ; mécaniques et chronos inchangés.

Sport / sans écran : **inchangés** (brief).

---

## Backup tests

| Test | Statut |
|------|--------|
| C — 2 DB, écriture concurrente hors snapshot | **OK** |
| C2 — même **fichier**, 2 connexions, export avant/après écriture | **OK** (point-in-time ; écriture pendant `BEGIN IMMEDIATE` inter-process non simulée — `node:sqlite` lève `database is locked` sans attente longue) |

---

## Gates

| Gate | Résultat |
|------|----------|
| `npm run typecheck` | **OK** |
| `npm test` | **1234** pass · **1** skip (`nodeSqlite` indispo) · **0** fail |
| `npx expo export --platform android` | **OK** (`dist/`) |
| `npm run qa:visual:capture` | **Bloqué** — timeout `visual-qa-ready` (web export OK, Playwright installé) |
| preview.19 QA sans désinstall | **NON EXÉCUTÉ** |
| APK perso | **NON EXÉCUTÉ** (contrainte mission) |
| Safe area Android natif | **NON EXÉCUTÉ** |

---

## Captures

| Fichier | Nature |
|---------|--------|
| `proto-web-reference-*.png` (store) | Références proto — **pas** avant/après 11C-R |
| Harness QA web | **Échec** ce run — pas de nouvelles PNG certifiées |

Toute capture web future doit être étiquetée **web** dans `media/v1-11c-captures/INDEX.md`.

---

## Fichiers modifiés (11C-R)

- `app/settings/index.tsx`
- `src/design-system/ui.tsx`, `VapeTracker.tsx`, `ux/TabWalletTitleBar.tsx`
- `src/domain/services/physicalDbBackupService.ts`, `autoBackupService.ts`
- `src/state/appStore.ts`
- `src/tests/v1-09jFinalRegressionFix.test.tsx`, `v1-11cCheckpoint.test.ts`, `v1-11cErgonomicsRender.test.tsx`, `helpers/nodeSqliteDb.ts`

---

## Checklist manuel

1. Accueil : contenu sous barre de statut (safe top) ; tab bar ne masque pas le bas du scroll.
2. Paramètres : même contrôle safe top sans header wallet.
3. Quêtes / Héros : barre titre + chips or/éclats tap 48dp ; pas de chevauchement status bar.
4. Vape : calendrier replié par défaut ; ouvrir section → grille inchangée fonctionnellement.
5. Thème sombre / clair : libellés boutons primaires lisibles (`colors.ink`).
6. Journal corrompu (QA backup) : app ready mais pas de refresh métier ; message recovery visible (à valider sur build interne).
7. Combat : erreur chargement → Réessayer → Attaquer (régression Jest + smoke royaume).

---

## Limites & suite

- Regénérer captures avec harness QA ou appareil Android (edge-to-edge).
- C2 : test concurrence intra-transaction même fichier si l’émulateur test gagne retry `busy_timeout` fiable.
- Pas V1-11D dans ce PR.