import { useCallback, useRef, useState } from 'react';
import { Text, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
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
    try {
      const db = await getDb();
      const r = await fn(db);
      setMsg(r.message);
      if (r.fxPlayback) {
        setFreshFxPlayback({
          updatedAt: r.fxPlayback.updatedAt,
          turnNumber: r.fxPlayback.turnNumber,
          fxSequence: r.fxPlayback.fxSequence,
          outcome: r.fxPlayback.outcome ?? null,
        });
      } else {
        setFreshFxPlayback(null);
      }
      const view = await getKingdomView(db);
      setKingdom(view);
      const ended = !!view.combat.outcome || !view.combat.active;
      if (ended || opts?.syncGlobal) {
        await refresh();
      }
    } catch (e) {
      setMsg(friendlyDbError(e));
    } finally {
      lock.current = false;
      kingdomUiLock.release();
      setBusy(false);
    }
  };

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

  const combatPanelProps = {
    combat: kingdom.combat,
    classId: kingdom.classId,
    skillLabel: skillNameForClass(kingdom.classId),
    skillReady,
    ultimateReady: ultimateIsReady,
    potionsLeft,
    potionStocks,
    busy,
    combatMode: kingdom.combat.combatMode,
    regionId: kingdom.combat.combatMode === 'campaign' ? activeRegionId : undefined,
    onAttack: () => {
      const turn = kingdom.combat.turnNumber;
      const rev = kingdom.combat.updatedAt;
      return run((db) =>
        performCombatAction(db, 'attack', turn, rev).then((r) => ({
          message: r.message,
          fxPlayback: r.fxPlayback ?? null,
        })),
      );
    },
    onDefend: () => {
      const turn = kingdom.combat.turnNumber;
      const rev = kingdom.combat.updatedAt;
      return run((db) =>
        performCombatAction(db, 'defend', turn, rev).then((r) => ({
          message: r.message,
          fxPlayback: r.fxPlayback ?? null,
        })),
      );
    },
    onSkill: () => {
      const turn = kingdom.combat.turnNumber;
      const rev = kingdom.combat.updatedAt;
      return run((db) =>
        performCombatAction(db, 'skill', turn, rev).then((r) => ({
          message: r.message,
          fxPlayback: r.fxPlayback ?? null,
        })),
      );
    },
    onUltimate: () => {
      const turn = kingdom.combat.turnNumber;
      const rev = kingdom.combat.updatedAt;
      return run((db) =>
        performCombatAction(db, 'ultimate', turn, rev).then((r) => ({
          message: r.message,
          fxPlayback: r.fxPlayback ?? null,
        })),
      );
    },
    onPotion: (action: Extract<CombatAction, 'potion_heal' | 'potion_focus' | 'potion_guard'>) => {
      const turn = kingdom.combat.turnNumber;
      const rev = kingdom.combat.updatedAt;
      return run(
        (db) =>
          performCombatAction(db, action, turn, rev).then((r) => ({
            message: r.message,
            fxPlayback: r.fxPlayback ?? null,
          })),
        { syncGlobal: true },
      );
    },
    freshFxPlayback,
    onFxKeysPlayed: (keys: string[]) => {
      if (!keys.length) return;
      void getDb()
        .then((db) => persistCombatFxPlayedKeys(db, keys))
        .catch(() => undefined);
    },
    onLeave: () =>
      run(
        async (db) => {
          await dismissCombat(db);
          router.back();
          return { message: 'Combat terminé.' };
        },
        { syncGlobal: true },
      ),
  };

  return (
    <Screen style={{ paddingTop: spacing.md }}>
      <CompactScreenHeader
        title="Combat"
        subtitle="Écran dédié — hors pile du bastion."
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