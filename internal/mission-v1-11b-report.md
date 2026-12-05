---
cursor:
  subagentId: "bc-66ba1fad-77a4-59c3-958e-90d9efb8c643"
---

# V1-11B — Intégrité économique, sync, persistance progression

Miroir store : `/cursor/stores/bc-a1167d28-b363-45dd-81da-abe99d485f64/internal/mission-v1-11b-report.md`

## Branche & PR

| | |
|--|--|
| Base / stack parent | PR **#80** (`v1/11a-backup-integrity`) |
| Branche 11B | `v1/11b-progression-integrity` |
| Checkpoint sauvegarde (11a) | `87812e5` — journal corrompu ≠ absent, pré-migration exige snapshot physique, reprise restore avant migrate |

## Cause XP / or stale UI

1. **XP** : `character_progress.total_xp` est un cache ; le ledger `xp_ledger` est la vérité. Un drift (import partiel, écriture sans `refreshCharacterFromLedger`) laissait le header/héros afficher un niveau obsolète jusqu’au prochain `refresh()` complet (souvent au focus d’un écran).
2. **Or / éclats** : crédits trackers/chronos mettaient à jour `wallet_ledger` mais pas `useAppStore.goldBalance` — le `TabWalletTitleBar` restait stale si l’utilisateur ne changeait pas d’onglet.

## Correctifs 11B

| Zone | Changement |
|------|------------|
| `progressionIntegrityService` | `reconcileProgressionOnStartup` : sync XP depuis ledger, éclats depuis ledger, `syncRetroSkillPoints` — **sans** crédit d’or ni reset bâtiments |
| `appStore` | `refreshEconomy()` léger ; bootstrap appelle reconcile avant projections habitudes |
| `progressionUiSync` + `rewardNotificationBridge` | Sync portefeuille UI après notification de récompense (chrono/paliers) |
| Checkpoint 11a (`87812e5`) | Journal corrompu détecté ; restore bloqué ; pré-migration dépend du snapshot SQLite physique |

## Cartographie progression (résumé)

| Ressource | Table / vérité | Cache UI | Sync |
|-----------|----------------|----------|------|
| XP | `xp_ledger` | `character_progress`, `appStore.character` | `refreshCharacterFromLedger`, `refreshEconomy` |
| Or | `wallet_ledger` (gold) | `appStore.goldBalance` | `refreshEconomy` / `refresh` |
| Éclats | `wallet_ledger` (shards) + colonne | `appStore.shardBalance` | reconcile startup + refresh |
| Skills | `hero_skill_unlocks` | écran héros (reload local) | `syncRetroSkillPoints` au boot |
| Trackers | tables `*_sessions` / events | écrans + `refreshToken` | inchangé (persist service) |
| Chronos | `challenge_sessions` | `CampChronoSummaries` | persistance DB (pas timer React) |

## Gates

| Gate | Résultat |
|------|----------|
| `npm run typecheck` | **OK** |
| Jest full | **1224** pass · **1** skip · **0** fail |
| `npx expo export --platform android` | **OK** (`dist/`) |
| Upgrade Android preview.19 (qa vc20) sans uninstall | **NON EXÉCUTÉ** |

## Tests

- `src/tests/v1-11aBackupIntegrity.test.ts` — checkpoint (+ journal corrompu)
- `src/tests/v1-11bProgressionIntegrity.test.ts` — scénarios **S01–S20**

## Checklist manuel

1. Accueil : confirmer un objectif → barre or/XP se met à jour sans changer d’onglet si overlay récompense.
2. Tracker vape : valider un palier → header or actualisé.
3. Paramètres → export : empreinte `contentSha256` inchangée après une session de jeu normale.
4. (Dev) Forcer `total_xp` incohérent en DB → redémarrer → niveau realigné sur ledger.
5. Restauration interrompue : journal FS toujours repris au boot.