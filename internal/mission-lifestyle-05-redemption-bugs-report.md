# MASTERPIECE REDEMPTION — Phase A (bugs UI)

**Branche:** `cursor/masterpiece-redemption-phase-a-dc05`  
**Base:** `06f450821837bcb92e19c60b115173774d21e756`  
**PR:** [#95](https://github.com/Srixtek/lifequest-renaissance/pull/95) (non merge)

## Synthèse

| Zone | Symptôme | Cause racine | Correctif | Preuve |
|------|----------|--------------|-----------|--------|
| Missions quotidiennes | « Enregistrement impossible pour le moment » | `acceptDailyQuest` faisait `throw` si `markActive` / lien offre échouait → `friendlyDbError` générique dans `DailyQuestsBlock` | Retour `{ ok: false, message }` explicite + vérif `UPDATE daily_quest_offers.changes` | Jest `v1-lifestyle-05-redemption-a.test.ts` |
| Sauvegardes | Texte trop clair sur fond blanc | `Body muted` thème clair sur `ScrollView` blanc sans surface | `MasterpieceCard` + textes `semantic.text.primary/secondary` en mode `embedded` | Capture store `media/masterpiece-redemption/` (post-push émulateur) |
| Succès | Filtres / tuiles / boutons qui se chevauchent | `filterRow` sans `gap`, tuiles métriques collées aux chips, bouton claim sans `flexShrink` | Espacement, `zIndex`, `claimBtn` encapsulé, titres `minWidth: 0` | Idem captures succès |
| Divers (nav) | Débordement barre titre | `TabLifestyleTitleBar` : retour + titre + 3 chips sur une ligne `nowrap` | Masquer chips globaux quand `leading` (écran catégorie) ; titre `flex:1` | Idem captures Divers |
| Journal | Libellés semaine tronqués | 7 colonnes `flex:1` + `weekday: short` sur petits écrans | `weekday: narrow`, `minWidth:0`, `adjustsFontSizeToFit` | Idem captures journal |
| Accueil | Bloc chronos vide volumineux | Section chronos toujours affichée avec carte vide | `CampChronoSummaries` → `null` si rien ; titre masqué via `onHasVisibleContent` | Idem captures accueil |
| Bilan | Filtres période + onglets + catégories empilés | `PeriodSelector` sur calendrier + pas de reset à changement d’onglet | Période masquée en vue calendrier ; reset filtre/métrique ; chip « Toutes » | Idem captures bilan |

## Fichiers modifiés

- `src/domain/services/dailyQuestService.ts`
- `src/design-system/DailyQuestsBlock.tsx` (inchangé — bénéficie du fix service)
- `src/design-system/ux/TabWalletTitleBar.tsx`
- `src/design-system/LifestyleAchievementFamiliesPanel.tsx`
- `src/design-system/masterpiece/calendar/WeekCalendar.tsx`
- `src/design-system/CampChronoSummaries.tsx`
- `app/(tabs)/camp.tsx`
- `app/(tabs)/stats.tsx`
- `app/settings/backup.tsx`
- `src/design-system/BackupSettingsSection.tsx`
- `src/tests/v1-lifestyle-05-redemption-a.test.ts`

## Audit écrans similaires

- **Titres onglet + chips** : même motif `TabLifestyleTitleBar` ; catégories Habitudes corrigées via `leading`.
- **Semaine** : `JournalWeekGlance` réutilise `MasterpieceWeekCalendar` → correctif partagé.
- **Filtres empilés** : pattern Bilan répliqué partiellement sur Succès (espacement chips).

## Tests exécutés (à compléter au push)

```bash
JEST_LIFESTYLE_PRODUCT=1 bunx jest src/tests/v1-lifestyle-05-redemption-a.test.ts --runInBand
bunx tsc --noEmit
bunx expo lint
```

## Captures avant/après

Destination propriétaire : `/cursor/stores/bc-a1167d28-b363-45dd-81da-abe99d485f64/media/masterpiece-redemption/`  
Comparatifs à déposer après build émulateur interne (pas de release GitHub dans cette phase).