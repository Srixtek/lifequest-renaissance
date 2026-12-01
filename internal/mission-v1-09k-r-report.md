---
cursor:
  subagentId: "bc-034a4bc6-7bea-5f90-8ec8-c81e9022ab1e"
---

# Rapport mission V1-09K-R — Economy safety patch

| Élément | Valeur |
|---------|--------|
| **Branche** | `v1/09k-r-economy-safety` |
| **Base** | `v1/09k-last-blockers` @ `2892e117165e4be81ca856e4a9b5a82457947a66` |
| **PR parent** | #63 |
| **Migration** | **034** inchangée |
| **Scope** | Économie uniquement |

## Verdict

**GO** — Idempotence annulation dette, marqueur compensation solde nul, quêtes renouvelables via `creditGold`, batteries de tests SQLite.

## Correctifs

| Problème | Fix | Tests |
|----------|-----|-------|
| Double annulation incrémente `amount_owed` | Clé stable `…:restore:{creditKey}`, dup **avant** UPDATE dette | `v1-09k-r` double cancel même / autre date |
| Ledger restore après mutation dette | INSERT ledger puis UPDATE dette (transaction) | idem |
| `compensateGoldAmount` solde 0 sans marqueur wallet | Ligne ledger `amount=0` + clé `compensation:wallet:{ref}` | `v1-09k-r` annulation solde nul |
| Missions renouvelables sans gross/net/repay | `creditGold` + champs résultat claim | `v1-09k-r` mission + dette |
| `voidVapeSession` — claims seuls | Assertions solde + dette rétablie | `v1-09k` + `v1-09k-r` void |

### Fichiers modifiés

- `src/domain/services/goldCompensationDebtService.ts` — `restoreDebtRepaymentsForCredit`
- `src/domain/services/economyCompensationService.ts` — `compensateGoldAmount`
- `src/domain/services/renewableQuestService.ts` — `claimRenewableQuest`
- `src/tests/v1-09kREconomySafety.test.ts` — **+9** scénarios brief
- `src/tests/v1-09kLastBlockers.test.ts` — void renforcé

### Scénarios brief (`v1-09kREconomySafety.test.ts`)

1. Double annulation même instant — **PASS**
2. Double annulation dates différentes — **PASS**
3. Annulation après remboursement partiel — **PASS**
4. Annulation solde nul + idempotence dette — **PASS**
5. Lignes repay legacy `amount=0` ignorées — **PASS**
6. Mission / récompense avec dette (gross/net/repay) — **PASS**
7. Repay n’augmente pas le solde dépensable — **PASS**
8. Backup / restore lignes repay — **PASS**
9. Void vape — balance + dette — **PASS**

## Gates

| Gate | Résultat |
|------|----------|
| `npm run typecheck` | OK |
| `npx jest --runInBand` | **927** pass, **1** skip (baseline 918 + **9** nouveaux) |
| `npx expo export --platform android` | OK (`dist/`) |

## Checklist test manuel

1. Palier vape avec dette ouverte → or absorbé, solde inchangé, plafond +gross.
2. Annuler le palier deux fois (même jour / lendemain) → dette identique à l’état après 1ʳᵉ annulation.
3. Void session après claim sous dette → dette rétablie, solde comme avant void.
4. Réclamer une quête renouvelable avec dette → toast/or cohérent, pas d’or fantôme.
5. Export / import `.lqbackup` après repay → lignes `compensation:debt-repay` conservées.

## Hors scope (respecté)

Pas d’ergo, FX, camp, migration 035, APK livré en CI utilisateur.