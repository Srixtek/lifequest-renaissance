import { useCallback, useMemo, useRef, useState } from 'react';
import { Text, View } from 'react-native';
import { useFocusEffect, useIsFocused, useRouter } from 'expo-router';
import { Body, Button, Screen } from '@/src/design-system/ui';
import { CombatPanel, type CombatFreshFxPlayback } from '@/src/design-system/CombatPanel';
import { spacing, typography, useThemedStyles } from '@/src/design-system/theme';
import { getDb } from '@/src/data/db/client';
import { friendlyDbError } from '@/src/utils/dbErrors';
import {
  dismissCombat,
  getKingdomView,
  performCombatAction,
  persistCombatFxPlayedKeys,
  skillNameForClass,
} from '@/src/domain/services/kingdomService';
import {
  combatStatsFromBonuses,
  skillAffordable,
  ultimateReady,
  type CombatAction,
} from '@/src/domain/combat/combatEngine';
import { COMBAT_POTION_LIMIT } from '@/src/data/content/heroSkillTree';
import { regionIdForCampaignFight } from '@/src/domain/rules/campaignRegion';
import { useAppStore } from '@/src/state/appStore';
import { kingdomUiLock } from '@/src/state/kingdomUiLock';
import type { CombatPotionId } from '@/src/data/content/combatPotions';
import { CompactScreenHeader } from '@/src/design-system/ux/CompactScreenHeader';
import { SecondaryLink } from '@/src/design-system/ui';

export default function KingdomCombatScreen() {
  const router = useRouter();
  const isFocused = useIsFocused();
  const refresh = useAppStore((s) => s.refresh);
  const styles = useThemedStyles((colors) => ({
    title: { ...typography.title, color: colors.ink, marginBottom: spacing.sm },
  }));
  const [kingdom, setKingdom] = useState<Awaited<ReturnType<typeof getKingdomView>> | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [freshFxPlayback, setFreshFxPlayback] = useState<CombatFreshFxPlayback | null>(null);
  const lock = useRef(false);

  const load = useCallback(async () => {
    try {
      setLoadError(null);
      setFreshFxPlayback(null);
      const db = await getDb();
      setKingdom(await getKingdomView(db));
    } catch (e) {
      setLoadError(friendlyDbError(e));
      setKingdom(null);
    }
  }, []);

  useFocusEffect(useCallback(() => { void load(); }, [load]));

  const run = async (
    fn: (
      db: Awaited<ReturnType<typeof getDb>>,
    ) => Promise<{ message: string; fxPlayback?: CombatFreshFxPlayback | null }>,
    opts?: { syncGlobal?: boolean },
  ) => {
    if (lock.current || !kingdomUiLock.tryAcquire()) return;
    lock.current = true;
    setBusy(true);
    let actionMessage = '';
    let fxPlayback: CombatFreshFxPlayback | null = null;
    try {
      const db = await getDb();
      const r = await fn(db);
      actionMessage = r.message;
      fxPlayback = r.fxPlayback
        ? {
            updatedAt: r.fxPlayback.updatedAt,
            turnNumber: r.fxPlayback.turnNumber,
            fxSequence: r.fxPlayback.fxSequence,
            outcome: r.fxPlayback.outcome ?? null,
          }
        : null;
    } catch (e) {
      setMsg(friendlyDbError(e));
      lock.current = false;
      kingdomUiLock.release();
      setBusy(false);
      return;
    }

    setMsg(actionMessage);
    if (fxPlayback) setFreshFxPlayback(fxPlayback);
    else setFreshFxPlayback(null);

    try {
      const db = await getDb();
      const view = await getKingdomView(db);
      setKingdom(view);
      const ended = !!view.combat.outcome || !view.combat.active;
      if (ended || opts?.syncGlobal) {
        await refresh();
      }
    } catch (e) {
      setMsg(`${actionMessage} · ${friendlyDbError(e)}`);
      try {
        const db = await getDb();
        setKingdom(await getKingdomView(db));
      } catch {
        /* keep previous kingdom snapshot */
      }
    } finally {
      lock.current = false;
      kingdomUiLock.release();
      setBusy(false);
    }
  };

  const onFxKeysPlayed = useCallback((keys: string[]) => {
    if (!keys.length) return;
    void getDb()
      .then((db) => persistCombatFxPlayedKeys(db, keys))
      .catch(() => undefined);
  }, []);

  if (!kingdom) {
    return (
      <Screen>
        {loadError ? (
          <View>
            <Body muted>{loadError}</Body>
            <View style={{ marginTop: spacing.md }}>
              <Button label="Réessayer" onPress={() => void load()} />
            </View>
          </View>
        ) : (
          <Body muted>Chargement du combat…</Body>
        )}
      </Screen>
    );
  }

  const skillReady = skillAffordable(kingdom.combat);
  const combatStats =
    kingdom.combat.combatStats ??
    combatStatsFromBonuses(
      kingdom.combatBonuses ?? { forgeLevel: 0, bastionLevel: 0, rempartsLevel: 0, trainingLevel: 0 },
      kingdom.classId,
    );
  const ultimateIsReady = ultimateReady(kingdom.combat, combatStats);
  const potionsLeft = Math.max(0, COMBAT_POTION_LIMIT - (kingdom.combat.potionsUsed ?? 0));
  const potionStocks: Partial<Record<CombatPotionId, number>> = kingdom.potionStocks ?? {};

  const activeRegionId = regionIdForCampaignFight(
    kingdom.campaign.regions,
    kingdom.campaign.stages,
    kingdom.combat.campaignStageId ?? kingdom.campaign.activeStageId,
    kingdom.campaign.highestUnlocked,
  );

  const combatRef = kingdom.combat;
  const classRef = kingdom.classId;
  const modeRef = kingdom.combat.combatMode;

  const onLeave = useCallback(
    () =>
      run(
        async (db) => {
          await dismissCombat(db);
          router.back();
          return { message: 'Combat terminé.' };
        },
        { syncGlobal: true },
      ),
    [router],
  );

  const combatPanelProps = useMemo(
    () => ({
      combat: combatRef,
      classId: classRef,
      skillLabel: skillNameForClass(classRef),
      skillReady,
      ultimateReady: ultimateIsReady,
      potionsLeft,
      potionStocks,
      busy,
      combatMode: modeRef,
      regionId: modeRef === 'campaign' ? activeRegionId : undefined,
      freshFxPlayback,
      onFxKeysPlayed,
      visualFxLive: isFocused,
      onAttack: () => {
        const turn = combatRef.turnNumber;
        const rev = combatRef.updatedAt;
        return run((db) =>
          performCombatAction(db, 'attack', turn, rev).then((r) => ({
            message: r.message,
            fxPlayback: r.fxPlayback ?? null,
          })),
        );
      },
      onDefend: () => {
        const turn = combatRef.turnNumber;
        const rev = combatRef.updatedAt;
        return run((db) =>
          performCombatAction(db, 'defend', turn, rev).then((r) => ({
            message: r.message,
            fxPlayback: r.fxPlayback ?? null,
          })),
        );
      },
      onSkill: () => {
        const turn = combatRef.turnNumber;
        const rev = combatRef.updatedAt;
        return run((db) =>
          performCombatAction(db, 'skill', turn, rev).then((r) => ({
            message: r.message,
            fxPlayback: r.fxPlayback ?? null,
          })),
        );
      },
      onUltimate: () => {
        const turn = combatRef.turnNumber;
        const rev = combatRef.updatedAt;
        return run((db) =>
          performCombatAction(db, 'ultimate', turn, rev).then((r) => ({
            message: r.message,
            fxPlayback: r.fxPlayback ?? null,
          })),
        );
      },
      onPotion: (action: Extract<CombatAction, 'potion_heal' | 'potion_focus' | 'potion_guard'>) => {
        const turn = combatRef.turnNumber;
        const rev = combatRef.updatedAt;
        return run(
          (db) =>
            performCombatAction(db, action, turn, rev).then((r) => ({
              message: r.message,
              fxPlayback: r.fxPlayback ?? null,
            })),
          { syncGlobal: true },
        );
      },
      onLeave,
    }),
    [
      activeRegionId,
      busy,
      classRef,
      combatRef,
      freshFxPlayback,
      isFocused,
      modeRef,
      onFxKeysPlayed,
      onLeave,
      potionStocks,
      potionsLeft,
      skillReady,
      ultimateIsReady,
    ],
  );

  return (
    <Screen style={{ paddingTop: spacing.md }}>
      <CompactScreenHeader
        title="Combat"
        subtitle="Arène, campagne ou entraînement"
        trailing={<SecondaryLink label="Retour" onPress={() => router.back()} />}
      />
      {msg ? <Body muted>{msg}</Body> : null}
      {kingdom.combat.active || kingdom.combat.outcome ? (
        <CombatPanel {...combatPanelProps} />
      ) : (
        <>
          <Text style={styles.title}>Aucun combat actif</Text>
          <Body muted>Lance une escarmouche depuis la campagne, l&apos;entraînement ou l&apos;arène.</Body>
          <Button label="Ouvrir la campagne" variant="secondary" onPress={() => router.push('/kingdom/campaign')} />
        </>
      )}
    </Screen>
  );
}