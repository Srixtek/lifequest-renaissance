---
cursor:
  subagentId: "bc-47165705-52c3-5ad3-ab65-a55f92fe0443"
---

# Rapport mission V1-09J — Final regression fix

| Élément | Valeur |
|---------|--------|
| **Branche** | `v1/09j-final-regression-fix` |
| **Base** | `v1/09i-final-fix-cleanup` @ `1e3922207e8a5f7627f4c5a2abcd9c37395c9bc6` |
| **Migration** | **034** inchangée |
| **Tests mission** | `src/tests/v1-09jFinalRegressionFix.test.tsx` (+7) |

## Verdict QA

**GO** — P0 hooks combat corrigés, FX sans rejeu snapshot, accueil stabilisé, tests comportementaux ajoutés ; gates à confirmer sur CI (typecheck, jest full, export Android).

---

## P0 — Combat hooks

| Défaut | Repro | Cause | Fix | Test | Résultat |
|--------|-------|-------|-----|------|----------|
| Violation rules of hooks | Ouvrir combat → crash React en dev | `useCallback` / `useMemo` après `if (!kingdom) return` | Hooks remontés avant l’early return ; props panel dans `useMemo` nullable | Source + montage UI retry | **PASS** |

Fichier : `app/kingdom/combat.tsx`

## P0 — Montage combat

| Défaut | Repro | Cause | Fix | Test | Résultat |
|--------|-------|-------|-----|------|----------|
| Pas de test comportement chargement | — | Tests 09I = lecture fichier | Mock `getDb` fail puis succès, `Réessayer` → `Attaquer` | `v1-09jFinalRegressionFix` UI | **PASS** |

## P1 — Camp perf

| Défaut | Repro | Cause | Fix | Test | Résultat |
|--------|-------|-------|-----|------|----------|
| Boucle refresh focus | Revenir sur accueil → refresh en rafale | `reloadWhatToDo` / `reloadVapeHint` dans les deps du focus ; mise à jour locale relançait le callback | `reloadCampOnFocus` unique, lecture store via `getState`, deps `[refresh]` | Compteur `refresh` = 1 | **PASS** |

Fichier : `app/(tabs)/camp.tsx`

## P1 — FX combat

| Défaut | Repro | Cause | Fix | Test | Résultat |
|--------|-------|-------|-----|------|----------|
| Rejeu issue au reload | Revenir sur combat terminé | `outcomeReloadSeq` depuis `combat.fxSequence` | Suppression du fallback ; lecture fresh uniquement | Source sans `outcomeReloadSeq` | **PASS** |
| Dégâts joueur sans float côté ennemi | Attaque / skill | `playPulse` flash seulement | Float `-damage` sur `floatEnemy` | Source | **PASS** |

Fichier : `src/design-system/CombatPanel.tsx`

## P1 — Économie / backup

| Défaut | Repro | Cause | Fix | Test | Résultat |
|--------|-------|-------|-----|------|----------|
| Backup « minimal » seulement | — | 09I = or seed 50 | Export avec royaume combat + objectif, fk_check | SQLite round-trip 09J | **PASS** |
| Dette / ledger | Crédit avec dette ouverte | — | (déjà 09I) renforcé | `creditGold` partiel + SUM ledger | **PASS** |

## P2 — Non traité (hors SLA)

- Ergo/copy/sprites : inchangés (déjà traités 09I).
- Audit écrans `arena` / `bastion` : pas de hooks après early return (OK via `useKingdomScreen`).

## Checklist test manuel

1. Combat : échec réseau/DB simulé → Réessayer → arène jouable.
2. Combat : attaque → chiffres côté ennemi ; pas de FX rejeu après navigation.
3. Accueil : focus unique, « Que faire maintenant » se remplit sans clignotement.
4. Porn/alcool palier avec dette : overlay brut/net (régression 09I).
5. Sauvegarde complète : export/import après session royaume.

## Contraintes

Pas d’APK · pas d’auto-merge · pas d’Expo Web · migration **034** intacte.