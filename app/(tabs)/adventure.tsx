import { useCallback, useRef, useState } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { Body, Button, Chip, Screen, TabScrollView } from '@/src/design-system/ui';
import { FantasyPanel } from '@/src/design-system/FantasyPanel';
import { type KingdomZone } from '@/src/design-system/KingdomScene';
import { KingdomZoneGrid } from '@/src/design-system/KingdomZoneGrid';
import { CollapsibleSection } from '@/src/design-system/CollapsibleSection';
import { ForgeEquipmentPanel } from '@/src/design-system/ForgeEquipmentPanel';
import { CombatPanel } from '@/src/design-system/CombatPanel';
import { EloriaCampaignPanel } from '@/src/design-system/EloriaCampaignPanel';
import { spacing, typography, useThemedStyles } from '@/src/design-system/theme';
import { FORGE_LEVEL_LABELS } from '@/src/data/content/kingdom';
import { getDb } from '@/src/data/db/client';
import { friendlyDbError } from '@/src/utils/dbErrors';
import {
  confirmBuildingUpgrade,
  confirmForgeUpgrade,
  dismissCombat,
  getKingdomView,
  performCombatAction,
  skillNameForClass,
  startCampaignCombat,
  startCombat,
  startTrainingCombat,
} from '@/src/domain/services/kingdomService';
import { combatStatsFromBonuses, skillAffordable, ultimateReady } from '@/src/domain/combat/combatEngine';
import { COMBAT_POTION_LIMIT } from '@/src/data/content/heroSkillTree';
import { MIST_WOLF_ID, THORN_GUARDIAN_ID, type ArenaEnemyId } from '@/src/data/content/kingdom';
import type { KingdomBuildingId } from '@/src/data/content/kingdomBuildings';
import { useAppStore } from '@/src/state/appStore';

export default function AdventureScreen() {
  const styles = useThemedStyles((colors) => ({
  section: { ...typography.label, color: colors.gold, marginTop: spacing.lg },
  goldValue: { ...typography.title, color: colors.gold, marginBottom: spacing.xs },
  enemyRow: { flexDirection: 'row', flexWrap: 'wrap', marginBottom: spacing.sm, gap: spacing.xs },
  forgePanel: { marginTop: spacing.sm },
  forgeTitle: { ...typography.subtitle, color: colors.gold, marginBottom: spacing.xs },
  forgeMeta: { ...typography.caption, color: colors.muted, marginBottom: spacing.sm, lineHeight: 18 },
  forgeActions: { gap: spacing.xs },
  forgeConfirm: { ...typography.caption, color: colors.ink, marginBottom: spacing.xs },
  contextHint: { marginTop: spacing.sm, gap: spacing.sm },
}));

  const router = useRouter();
  const params = useLocalSearchParams<{ openCombat?: string; openForge?: string }>();
  const refresh = useAppStore((s) => s.refresh);
  const [kingdom, setKingdom] = useState<Awaited<ReturnType<typeof getKingdomView>> | null>(null);
  const [kingdomMsg, setKingdomMsg] = useState<string | null>(null);
  const [forgeOpen, setForgeOpen] = useState(false);
  const [forgeConfirm, setForgeConfirm] = useState(false);
  const [bastionOpen, setBastionOpen] = useState(false);
  const [buildingConfirm, setBuildingConfirm] = useState<KingdomBuildingId | null>(null);
  const [combatOpen, setCombatOpen] = useState(false);
  const [trainingOpen, setTrainingOpen] = useState(false);
  const [campaignOpen, setCampaignOpen] = useState(false);
  const [pickedEnemy, setPickedEnemy] = useState<ArenaEnemyId>(THORN_GUARDIAN_ID);
  const [kingdomBusy, setKingdomBusy] = useState(false);
  const kingdomLock = useRef(false);

  const load = useCallback(async () => {
    const db = await getDb();
    setKingdom(await getKingdomView(db));
  }, []);

  const runKingdom = async (fn: (db: Awaited<ReturnType<typeof getDb>>) => Promise<{ message: string }>) => {
    if (kingdomLock.current) return;
    kingdomLock.current = true;
    setKingdomBusy(true);
    try {
      const db = await getDb();
      const r = await fn(db);
      setKingdomMsg(r.message);
    } catch (err) {
      setKingdomMsg(friendlyDbError(err));
    } finally {
      try {
        await refresh();
        await load();
      } finally {
        kingdomLock.current = false;
        setKingdomBusy(false);
      }
    }
  };

  const onZone = async (zone: KingdomZone) => {
    if (zone === 'remparts') {
      setBastionOpen(true);
      setBuildingConfirm('remparts');
      setForgeOpen(false);
      setCombatOpen(false);
      setTrainingOpen(false);
      setCampaignOpen(false);
      setKingdomMsg('Remparts — améliore la défense passive du bastion.');
      return;
    }
    if (zone === 'training') {
      setTrainingOpen(true);
      setBastionOpen(false);
      setForgeOpen(false);
      setCombatOpen(false);
      setCampaignOpen(false);
      if (
        kingdom?.combat.combatMode === 'training' &&
        (kingdom.combat.active || kingdom.combat.outcome)
      ) {
        setCombatOpen(true);
      }
      return;
    }
    if (zone === 'bastion') {
      setBastionOpen(true);
      setForgeOpen(false);
      setCombatOpen(false);
      setTrainingOpen(false);
      setCampaignOpen(false);
      return;
    }
    if (zone === 'forge') {
      setForgeOpen(true);
      setBastionOpen(false);
      setCombatOpen(false);
      setCampaignOpen(false);
      return;
    }
    if (zone === 'combat') {
      setForgeOpen(false);
      setCampaignOpen(false);
      const campaignInProgress =
        kingdom?.combat.combatMode === 'campaign' &&
        (kingdom.combat.active || !!kingdom.combat.outcome);
      if (campaignInProgress && kingdom.combat.active) {
        setCombatOpen(true);
        setKingdomMsg(
          'Une étape de campagne est en cours — ouvre la Forêt d\'Eloria pour reprendre le combat.',
        );
        return;
      }
      setCombatOpen(true);
      if (!kingdom?.combat.active) {
        const eid = kingdom?.combat.enemyId;
        setPickedEnemy(eid === MIST_WOLF_ID ? MIST_WOLF_ID : THORN_GUARDIAN_ID);
      }
      if (kingdom?.combat.combatMode === 'arena' && kingdom.combat.outcome && !kingdom.combat.active) {
        setKingdomMsg('Dernier résultat en attente — choisis un adversaire pour une nouvelle escarmouche, ou termine via le panneau ci-dessous si affiché.');
      }
      return;
    }
    if (zone === 'forest') {
      setCampaignOpen(true);
      setForgeOpen(false);
      setCombatOpen(kingdom?.combat.combatMode === 'campaign' && !!kingdom.combat.active);
      return;
    }
  };

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  useFocusEffect(
    useCallback(() => {
      if (params.openCombat === '1') {
        setForgeOpen(false);
        const campaignOngoing =
          kingdom?.combat.combatMode === 'campaign' &&
          kingdom.combat.active;
        if (campaignOngoing) {
          setCampaignOpen(true);
          setCombatOpen(true);
        } else {
          setCampaignOpen(false);
          setCombatOpen(true);
        }
      }
      if (params.openForge === '1') {
        setForgeOpen(true);
        setCombatOpen(false);
      }
      return undefined;
    }, [params.openCombat, params.openForge, kingdom?.combat.combatMode, kingdom?.combat.active]),
  );

  if (!kingdom) {
    return (
      <Screen>
        <Body>Chargement…</Body>
      </Screen>
    );
  }

  const skillReady = skillAffordable(kingdom.combat);
  const combatStats =
    kingdom.combat.combatStats ??
    combatStatsFromBonuses(kingdom.combatBonuses ?? { forgeLevel: 0, bastionLevel: 0, rempartsLevel: 0, trainingLevel: 0 }, kingdom.classId);
  const ultimateIsReady = ultimateReady(kingdom.combat, combatStats);
  const potionsLeft = Math.max(0, COMBAT_POTION_LIMIT - (kingdom.combat.potionsUsed ?? 0));
  const campaignCombatVisible =
    kingdom.combat.combatMode === 'campaign' && (kingdom.combat.active || !!kingdom.combat.outcome);
  const arenaCombatActive = kingdom.combat.combatMode === 'arena' && kingdom.combat.active;
  const trainingCombatActive = kingdom.combat.combatMode === 'training' && kingdom.combat.active;
  const trainingCombatVisible =
    kingdom.combat.combatMode === 'training' && (kingdom.combat.active || !!kingdom.combat.outcome);
  const arenaOutcomePending =
    kingdom.combat.combatMode === 'arena' && !kingdom.combat.active && !!kingdom.combat.outcome;
  const campaignBlocksArena =
    kingdom.combat.combatMode === 'campaign' && kingdom.combat.active && !kingdom.combat.outcome;

  const activeRegionId =
    kingdom.campaign?.regions.find(
      (r) =>
        kingdom.campaign!.highestUnlocked >= r.stageStart &&
        kingdom.campaign!.highestUnlocked <= r.stageEnd,
    )?.id ?? 'forest';

  const combatPanelProps = {
    combat: kingdom.combat,
    classId: kingdom.classId,
    skillLabel: skillNameForClass(kingdom.classId),
    skillReady,
    ultimateReady: ultimateIsReady,
    potionsLeft,
    busy: kingdomBusy,
    combatMode: kingdom.combat.combatMode,
    regionId: kingdom.combat.combatMode === 'campaign' ? activeRegionId : undefined,
    onAttack: () => {
      const turn = kingdom.combat.turnNumber;
      const rev = kingdom.combat.updatedAt;
      return runKingdom(async (db) => {
        const r = await performCombatAction(db, 'attack', turn, rev);
        return { message: r.message };
      });
    },
    onDefend: () => {
      const turn = kingdom.combat.turnNumber;
      const rev = kingdom.combat.updatedAt;
      return runKingdom(async (db) => {
        const r = await performCombatAction(db, 'defend', turn, rev);
        return { message: r.message };
      });
    },
    onSkill: () => {
      const turn = kingdom.combat.turnNumber;
      const rev = kingdom.combat.updatedAt;
      return runKingdom(async (db) => {
        const r = await performCombatAction(db, 'skill', turn, rev);
        return { message: r.message };
      });
    },
    onUltimate: () => {
      const turn = kingdom.combat.turnNumber;
      const rev = kingdom.combat.updatedAt;
      return runKingdom(async (db) => {
        const r = await performCombatAction(db, 'ultimate', turn, rev);
        return { message: r.message };
      });
    },
    onPotionHeal: () => {
      const turn = kingdom.combat.turnNumber;
      const rev = kingdom.combat.updatedAt;
      return runKingdom(async (db) => {
        const r = await performCombatAction(db, 'potion_heal', turn, rev);
        return { message: r.message };
      });
    },
    onPotionFocus: () => {
      const turn = kingdom.combat.turnNumber;
      const rev = kingdom.combat.updatedAt;
      return runKingdom(async (db) => {
        const r = await performCombatAction(db, 'potion_focus', turn, rev);
        return { message: r.message };
      });
    },
    onPotionGuard: () => {
      const turn = kingdom.combat.turnNumber;
      const rev = kingdom.combat.updatedAt;
      return runKingdom(async (db) => {
        const r = await performCombatAction(db, 'potion_guard', turn, rev);
        return { message: r.message };
      });
    },
    onLeave: () =>
      runKingdom(async (db) => {
        await dismissCombat(db);
        setCombatOpen(false);
        return { message: 'Retour au bastion.' };
      }),
  };

  return (
    <TabScrollView>
      <Body muted>Royaume d&apos;Eloria — choisis une zone ci-dessous.</Body>
      <FantasyPanel accent>
        <Text style={styles.goldValue}>{kingdom.gold} or</Text>
        <Body muted>
          {`Forge : ${kingdom.forge.label} (+${kingdom.forge.damageBonus} dégâts). ${
            kingdom.hasTrophy ? 'Bannière du bastion obtenue.' : 'Première victoire arène : bannière (sans or).'
          }`}
        </Body>
      </FantasyPanel>
      <KingdomZoneGrid
        rempartsLevel={kingdom.buildings.find((b) => b.id === 'remparts')?.level ?? 0}
        trainingLevel={kingdom.buildings.find((b) => b.id === 'training')?.level ?? 0}
        onZone={onZone}
        onCampaign={() => router.push('/kingdom/campaign')}
      />
      <CollapsibleSection title="Vue du bastion" hint="Aperçu décoratif" defaultOpen={false}>
        <Body muted>
          Forge {kingdom.forge.label} · Remparts niv.{' '}
          {kingdom.buildings.find((b) => b.id === 'remparts')?.level ?? 0}
        </Body>
      </CollapsibleSection>
      {kingdom.combat.active ? (
        <FantasyPanel style={styles.forgePanel}>
          <Text style={styles.forgeTitle}>Combat en cours</Text>
          <Body muted>Ton affrontement reprend ici — les stats sont figées depuis le début du combat.</Body>
        </FantasyPanel>
      ) : null}
      {kingdom.gold === 0 && !kingdom.combat.active && !forgeOpen && !combatOpen ? (
        <Body muted>
          L&apos;or vient des actions réelles : onglet Quêtes (missions du jour, sport, proches…), pas du combat.
        </Body>
      ) : null}
      {kingdomMsg ? <Body muted>{kingdomMsg}</Body> : null}
      {trainingOpen ? (
        <FantasyPanel style={styles.forgePanel}>
          <Text style={styles.forgeTitle}>Cour d&apos;entraînement</Text>
          <Text style={styles.forgeMeta}>
            Combat d&apos;entraînement sans or ni progression campagne — idéal pour la concentration.
          </Text>
          {trainingCombatVisible && combatOpen ? (
            <CombatPanel {...combatPanelProps} />
          ) : (
            <Button
              label="Commencer l'entraînement"
              variant="primary"
              onPress={() =>
                runKingdom(async (db) => {
                  const r = await startTrainingCombat(db);
                  if (r.ok) {
                    setCombatOpen(true);
                  }
                  return { message: r.message };
                })
              }
              disabled={kingdomBusy || campaignBlocksArena}
            />
          )}
          <Button
            label="Aller à l'arène officielle"
            variant="secondary"
            compact
            onPress={() => {
              setTrainingOpen(false);
              void onZone('combat');
            }}
          />
        </FantasyPanel>
      ) : null}
      {bastionOpen ? (
        <FantasyPanel style={styles.forgePanel}>
          <Text style={styles.forgeTitle}>Bâtiments du bastion</Text>
          <Text style={styles.forgeMeta}>
            Améliorations permanentes — or dépensé uniquement (aucun revenu passif).
          </Text>
          {kingdom.buildings.map((b) => (
            <View key={b.id} style={{ marginBottom: spacing.sm }}>
              <Text style={styles.forgeTitle}>
                {b.label} · {b.levelLabel} (niv. {b.level})
              </Text>
              <Text style={styles.forgeMeta}>{b.effectSummary}</Text>
              {b.nextLevel && b.upgradeCost ? (
                buildingConfirm === b.id ? (
                  <View style={styles.forgeActions}>
                    <Text style={styles.forgeConfirm}>Dépenser {b.upgradeCost} or ?</Text>
                    <Button
                      label="Confirmer"
                      disabled={kingdomBusy || !b.canUpgrade}
                      onPress={() =>
                        runKingdom(async (db) => {
                          const r = await confirmBuildingUpgrade(db, b.id, b.level);
                          setBuildingConfirm(null);
                          return { message: r.message };
                        })
                      }
                    />
                    <Button label="Annuler" variant="ghost" onPress={() => setBuildingConfirm(null)} />
                  </View>
                ) : (
                  <Button
                    label={
                      b.canUpgrade
                        ? `Améliorer · ${b.upgradeCost} or`
                        : `Améliorer · ${b.upgradeCost} or (insuffisant)`
                    }
                    variant={b.canUpgrade ? 'primary' : 'secondary'}
                    disabled={kingdomBusy || !b.canUpgrade}
                    onPress={() => setBuildingConfirm(b.id)}
                  />
                )
              ) : (
                <Body muted>Niveau maximum.</Body>
              )}
            </View>
          ))}
          <Button label="Fermer" variant="ghost" onPress={() => setBastionOpen(false)} />
        </FantasyPanel>
      ) : null}
      {forgeOpen ? (
        <FantasyPanel style={styles.forgePanel}>
          <Text style={styles.forgeTitle}>
            Forge · {FORGE_LEVEL_LABELS[kingdom.forge.level]} (niv. {kingdom.forge.level})
          </Text>
          <Text style={styles.forgeMeta}>
            Dégâts {kingdom.forge.baseDamagePreview}
            {kingdom.forge.nextLevel && kingdom.forge.upgradeCost
              ? ` · prochain : ${FORGE_LEVEL_LABELS[kingdom.forge.nextLevel]} — ${kingdom.forge.upgradeCost} or`
              : ' · niveau max'}
          </Text>
          {kingdom.forge.nextLevel && kingdom.forge.upgradeCost ? (
            forgeConfirm ? (
              <View style={styles.forgeActions}>
                <Text style={styles.forgeConfirm}>Dépenser {kingdom.forge.upgradeCost} or ?</Text>
                <Button
                  label="Confirmer"
                  disabled={kingdomBusy || !kingdom.canUpgrade}
                  onPress={() =>
                    runKingdom(async (db) => {
                      const r = await confirmForgeUpgrade(db, kingdom.forge.level);
                      setForgeConfirm(false);
                      return { message: r.message };
                    })
                  }
                  compact
                />
                <Button label="Annuler" variant="ghost" onPress={() => setForgeConfirm(false)} compact />
              </View>
            ) : (
              <Button
                label={
                  kingdom.canUpgrade
                    ? `Améliorer · ${kingdom.forge.upgradeCost} or`
                    : `Améliorer · ${kingdom.forge.upgradeCost} or (insuffisant)`
                }
                disabled={!kingdom.canUpgrade || kingdomBusy}
                onPress={() => setForgeConfirm(true)}
                compact
              />
            )
          ) : null}
          <ForgeEquipmentPanel
            busy={kingdomBusy}
            onMessage={setKingdomMsg}
            onRefresh={load}
          />
          <Button label="Fermer la forge" variant="ghost" onPress={() => setForgeOpen(false)} />
        </FantasyPanel>
      ) : null}
      {campaignOpen ? (
        <EloriaCampaignPanel
          campaign={kingdom.campaign}
          busy={kingdomBusy}
          combatOpen={combatOpen && (kingdom.combat.active || !!kingdom.combat.outcome)}
          onResume={() => {
            if (kingdom.campaign.activeStageId) {
              setCombatOpen(true);
              runKingdom(async (db) => {
                const r = await startCampaignCombat(db, kingdom.campaign.activeStageId!);
                return { message: r.message };
              });
            }
          }}
          onStartStage={(stageId) =>
            runKingdom(async (db) => {
              const r = await startCampaignCombat(db, stageId);
              if (r.ok) setCombatOpen(true);
              return { message: r.message };
            })
          }
        />
      ) : null}
      {campaignOpen && combatOpen && campaignCombatVisible ? (
        <CombatPanel {...combatPanelProps} />
      ) : null}
      {combatOpen && !campaignOpen ? (
        campaignCombatVisible && kingdom.combat.active ? (
          <FantasyPanel style={styles.contextHint}>
            <Body>
              Combat de campagne en cours — ouvre la Forêt d&apos;Eloria pour combattre ou voir le résultat.
            </Body>
            <Button
              label="Aller à la Forêt"
              compact
              onPress={() => {
                setCampaignOpen(true);
                setCombatOpen(true);
                setForgeOpen(false);
              }}
            />
          </FantasyPanel>
        ) : arenaCombatActive || trainingCombatActive ? (
          <CombatPanel {...combatPanelProps} />
        ) : (
          <FantasyPanel>
            <Text style={styles.section}>Arène — choisir l&apos;adversaire</Text>
            <Body muted>Pour t&apos;entraîner sans récompense, ouvre la cour via le bastion (gym niv. 1+).</Body>
            {arenaOutcomePending ? (
              <View style={styles.forgeActions}>
                <Body muted>Dernier combat terminé — tu peux enchaîner ou fermer le résultat.</Body>
                <Button
                  label="Fermer le dernier résultat"
                  variant="ghost"
                  compact
                  onPress={() =>
                    runKingdom(async (db) => {
                      await dismissCombat(db);
                      return { message: 'Arène prête pour un nouveau défi.' };
                    })
                  }
                />
              </View>
            ) : null}
            {campaignBlocksArena ? (
              <Body muted>Une étape de campagne bloque l&apos;arène — termine ce combat d&apos;abord.</Body>
            ) : null}
            <View style={styles.enemyRow}>
              {kingdom.enemies.map((e) => (
                <Chip
                  key={e.id}
                  label={`${e.name} (${e.baseHp} PV)`}
                  selected={pickedEnemy === e.id}
                  onPress={() => setPickedEnemy(e.id as ArenaEnemyId)}
                />
              ))}
            </View>
            <Button
              label="Engager le combat"
              onPress={() =>
                runKingdom(async (db) => {
                  const r = await startCombat(db, pickedEnemy);
                  return { message: r.message };
                })
              }
              disabled={kingdomBusy || campaignBlocksArena}
            />
          </FantasyPanel>
        )
      ) : null}
    </TabScrollView>
  );
}
