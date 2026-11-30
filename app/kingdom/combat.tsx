import { useCallback, useRef, useState } from 'react';
import { Text } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { Body, Button, Screen } from '@/src/design-system/ui';
import { CombatPanel } from '@/src/design-system/CombatPanel';
import { spacing, typography, useThemedStyles } from '@/src/design-system/theme';
import { getDb } from '@/src/data/db/client';
import { friendlyDbError } from '@/src/utils/dbErrors';
import {
  dismissCombat,
  getKingdomView,
  performCombatAction,
  skillNameForClass,
} from '@/src/domain/services/kingdomService';
import { combatStatsFromBonuses, skillAffordable, ultimateReady } from '@/src/domain/combat/combatEngine';
import { COMBAT_POTION_LIMIT } from '@/src/data/content/heroSkillTree';
import { regionIdForCampaignFight } from '@/src/domain/rules/campaignRegion';
import { useAppStore } from '@/src/state/appStore';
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
  const lock = useRef(false);

  const load = useCallback(async () => {
    const db = await getDb();
    setKingdom(await getKingdomView(db));
  }, []);

  useFocusEffect(useCallback(() => { void load(); }, [load]));

  const run = async (
    fn: (db: Awaited<ReturnType<typeof getDb>>) => Promise<{ message: string }>,
    opts?: { syncGlobal?: boolean },
  ) => {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    try {
      const db = await getDb();
      const r = await fn(db);
      setMsg(r.message);
      await load();
      const view = await getKingdomView(await getDb());
      const ended = !!view.combat.outcome || !view.combat.active;
      if (ended || opts?.syncGlobal) {
        await refresh();
      }
    } catch (e) {
      setMsg(friendlyDbError(e));
    } finally {
      lock.current = false;
      setBusy(false);
    }
  };

  if (!kingdom) {
    return (
      <Screen>
        <Body muted>Chargement du combat…</Body>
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
    busy,
    combatMode: kingdom.combat.combatMode,
    regionId: kingdom.combat.combatMode === 'campaign' ? activeRegionId : undefined,
    onAttack: () => {
      const turn = kingdom.combat.turnNumber;
      const rev = kingdom.combat.updatedAt;
      return run((db) => performCombatAction(db, 'attack', turn, rev).then((r) => ({ message: r.message })));
    },
    onDefend: () => {
      const turn = kingdom.combat.turnNumber;
      const rev = kingdom.combat.updatedAt;
      return run((db) => performCombatAction(db, 'defend', turn, rev).then((r) => ({ message: r.message })));
    },
    onSkill: () => {
      const turn = kingdom.combat.turnNumber;
      const rev = kingdom.combat.updatedAt;
      return run((db) => performCombatAction(db, 'skill', turn, rev).then((r) => ({ message: r.message })));
    },
    onUltimate: () => {
      const turn = kingdom.combat.turnNumber;
      const rev = kingdom.combat.updatedAt;
      return run((db) => performCombatAction(db, 'ultimate', turn, rev).then((r) => ({ message: r.message })));
    },
    onPotionHeal: () => {
      const turn = kingdom.combat.turnNumber;
      const rev = kingdom.combat.updatedAt;
      return run(
        (db) => performCombatAction(db, 'potion_heal', turn, rev).then((r) => ({ message: r.message })),
        { syncGlobal: true },
      );
    },
    onPotionFocus: () => {
      const turn = kingdom.combat.turnNumber;
      const rev = kingdom.combat.updatedAt;
      return run(
        (db) => performCombatAction(db, 'potion_focus', turn, rev).then((r) => ({ message: r.message })),
        { syncGlobal: true },
      );
    },
    onPotionGuard: () => {
      const turn = kingdom.combat.turnNumber;
      const rev = kingdom.combat.updatedAt;
      return run(
        (db) => performCombatAction(db, 'potion_guard', turn, rev).then((r) => ({ message: r.message })),
        { syncGlobal: true },
      );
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