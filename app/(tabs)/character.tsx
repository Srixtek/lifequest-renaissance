import { useCallback, useEffect, useMemo, useState } from 'react';
import { AppState, BackHandler, Pressable, Text, View } from 'react-native';
import { Redirect, useFocusEffect } from 'expo-router';
import { LIFESTYLE_PRODUCT } from '@/src/config/lifestyleProduct';
import { Body, TabScrollView } from '@/src/design-system/ui';
import { ToastBanner } from '@/src/design-system/ux/ToastBanner';
import { CompactScreenHeader } from '@/src/design-system/ux/CompactScreenHeader';
import { TabWalletTitleBar } from '@/src/design-system/ux/TabWalletTitleBar';
import { spacing, typography, useThemedStyles } from '@/src/design-system/theme';
import { useAppStore } from '@/src/state/appStore';
import { getDb } from '@/src/data/db/client';
import { listEquipment, listInventory } from '@/src/data/db/repositories/rpgRepo';
import * as forgeEquipmentRepo from '@/src/data/db/repositories/forgeEquipmentRepo';
import {
  equipForgeItem,
  unequipForgeSlot,
  toggleForgedFavorite,
  toggleForgedProtected,
  confirmSellForgedEquipment,
  listEquippedForgePieces,
  type ForgeSellConfirmation,
} from '@/src/domain/services/forgeEquipmentService';
import { forgeResaleGoldForRow } from '@/src/domain/services/forgeLedger';
import { FORGE_EQUIPMENT_BY_ID } from '@/src/data/content/forgeEquipmentCatalog';
import { getKingdomCombatBonuses } from '@/src/domain/services/kingdomService';
import { friendlyDbError } from '@/src/utils/dbErrors';
import { XP_PER_LEVEL } from '@/src/domain/rules/xp';
import type { ClassId, InventoryItem } from '@/src/domain/models/types';
import type { ForgeEquipSlot } from '@/src/data/content/forgeEquipmentCatalog';
import {
  buildLiveHeroStats,
  HERO_TAB_LABELS,
  HERO_TABS,
  slotLabel,
  type HeroTab,
} from '@/src/design-system/hero/heroScreenModel';
import { HeroPersonnagePanel } from '@/src/design-system/hero/HeroPersonnagePanel';
import { HeroInventairePanel } from '@/src/design-system/hero/HeroInventairePanel';
import { HeroCompetencesPanel } from '@/src/design-system/hero/HeroCompetencesPanel';
import {
  confirmUnlockHeroSkill,
  getHeroSkillBoard,
  type HeroSkillBoard,
} from '@/src/domain/services/heroSkillService';
import type { ForgedEquipmentRow } from '@/src/data/db/repositories/forgeEquipmentRepo';
import type { EquipmentSlot } from '@/src/domain/models/types';
import type { KingdomCombatBonuses } from '@/src/data/content/kingdomBuildings';
import { playMilestoneConfirmFx } from '@/src/domain/services/milestoneConfirmFx';

export default function CharacterScreen() {
  if (LIFESTYLE_PRODUCT) {
    return <Redirect href="/(tabs)/camp" />;
  }
  const styles = useThemedStyles((colors) => ({
    tabRow: { flexDirection: 'row', gap: spacing.xs, marginTop: spacing.sm, marginBottom: spacing.sm },
    tab: {
      flex: 1,
      paddingVertical: spacing.sm,
      borderRadius: 8,
      borderWidth: 1,
      borderColor: colors.line,
      alignItems: 'center',
      backgroundColor: colors.bgElevated,
    },
    tabActive: { borderColor: colors.gold, backgroundColor: colors.card },
    tabText: { ...typography.caption, fontWeight: '700', color: colors.muted },
    tabTextActive: { color: colors.goldBright },
    invLegacy: { marginTop: spacing.md },
    section: { ...typography.label, color: colors.gold, marginBottom: spacing.sm },
    invCard: { marginBottom: spacing.sm },
    invHeader: { flexDirection: 'row', justifyContent: 'space-between' },
    itemName: { ...typography.subtitle, color: colors.ink },
    qty: { ...typography.subtitle, color: colors.gold },
    hint: { ...typography.caption, color: colors.muted },
  }));

  const profile = useAppStore((s) => s.profile);
  const character = useAppStore((s) => s.character);
  const goldBalance = useAppStore((s) => s.goldBalance);
  const refreshApp = useAppStore((s) => s.refresh);

  const [tab, setTab] = useState<HeroTab>('personnage');
  const [inv, setInv] = useState<InventoryItem[]>([]);
  const [eq, setEq] = useState<EquipmentSlot[]>([]);
  const [forged, setForged] = useState<ForgedEquipmentRow[]>([]);
  const [resaleByCatalog, setResaleByCatalog] = useState<Record<string, number>>({});
  const [bonuses, setBonuses] = useState<KingdomCombatBonuses | null>(null);
  const [heroMsg, setHeroMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [pendingSlot, setPendingSlot] = useState<ForgeEquipSlot | null>(null);
  const [skillBoard, setSkillBoard] = useState<HeroSkillBoard | null>(null);
  const [pendingSkill, setPendingSkill] = useState<string | null>(null);
  const classId = (profile?.classId ?? 'rodeur') as ClassId;

  const reload = useCallback(async () => {
    const db = await getDb();
    setInv(await listInventory(db));
    setEq(await listEquipment(db));
    const forgedRows = await forgeEquipmentRepo.listForgedEquipment(db);
    setForged(forgedRows);
    const resaleMap: Record<string, number> = {};
    for (const row of forgedRows) {
      const def = FORGE_EQUIPMENT_BY_ID[row.catalogId];
      if (!def) continue;
      const price = await forgeResaleGoldForRow(db, row, def);
      if (price != null && price > 0) resaleMap[row.catalogId] = price;
    }
    setResaleByCatalog(resaleMap);
    setBonuses(await getKingdomCombatBonuses(db));
    setSkillBoard(await getHeroSkillBoard(db, classId));
  }, [classId]);

  const reloadWithStore = useCallback(async () => {
    await reload();
    await refreshApp();
  }, [reload, refreshApp]);

  useFocusEffect(
    useCallback(() => {
      reload().catch(() => undefined);
    }, [reload]),
  );

  useFocusEffect(
    useCallback(() => {
      const onBack = () => {
        if (pendingSlot) {
          setPendingSlot(null);
          setHeroMsg(null);
          return true;
        }
        if (tab === 'inventaire') {
          setTab('personnage');
          return true;
        }
        return false;
      };
      const sub = BackHandler.addEventListener('hardwareBackPress', onBack);
      return () => sub.remove();
    }, [pendingSlot, tab]),
  );

  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      if (state !== 'active') setPendingSlot(null);
    });
    return () => sub.remove();
  }, []);

  useEffect(() => {
    if (!heroMsg || heroMsg.includes('Erreur')) return undefined;
    const id = setTimeout(() => setHeroMsg(null), 3600);
    return () => clearTimeout(id);
  }, [heroMsg]);

  const level = character?.level ?? 1;
  const totalXp = character?.totalXp ?? 0;
  const inLevelXp = totalXp - (level - 1) * XP_PER_LEVEL;
  const shards = character?.shards ?? 0;

  const heroStats = useMemo(() => {
    if (!bonuses) return null;
    const pieces = forged
      .filter((f) => eq.some((s) => s.itemId === f.catalogId))
      .map((f) => ({ catalogId: f.catalogId, upgradeLevel: f.upgradeLevel }));
    return buildLiveHeroStats(pieces, bonuses, classId, skillBoard?.aggregatedEffect);
  }, [bonuses, classId, eq, forged, skillBoard?.aggregatedEffect]);

  const run = async (fn: () => Promise<void>) => {
    setBusy(true);
    try {
      await fn();
    } catch (e) {
      setHeroMsg(friendlyDbError(e));
      setBusy(false);
      return;
    }
    try {
      await reloadWithStore();
    } catch (e) {
      await reload().catch(() => undefined);
      setHeroMsg(`Action enregistrée · ${friendlyDbError(e)}`);
    } finally {
      setBusy(false);
    }
  };

  const runHeroTx = async (fn: () => Promise<{ ok: boolean; message: string }>): Promise<boolean> => {
    setBusy(true);
    let ok = false;
    let message = '';
    try {
      const r = await fn();
      ok = r.ok;
      message = r.message;
      setHeroMsg(r.message);
    } catch (e) {
      setHeroMsg(friendlyDbError(e));
      setBusy(false);
      return false;
    }
    try {
      if (ok) await reloadWithStore();
      else await reload();
    } catch (e) {
      await reload().catch(() => undefined);
      setHeroMsg(`${message} · ${friendlyDbError(e)}`);
    } finally {
      setBusy(false);
    }
    return ok;
  };

  const onEquipSlot = (slot: string) => {
    setPendingSlot(slot as ForgeEquipSlot);
    setTab('inventaire');
    setHeroMsg(`Choisis une pièce pour : ${slotLabel(slot)}.`);
  };

  return (
    <TabScrollView header={<TabWalletTitleBar title="Héros" />}>
      <CompactScreenHeader title="Héros" subtitle="Équipement forge, stats combat et compétences." />

      <View style={styles.tabRow}>
        {HERO_TABS.map((t) => {
          const active = tab === t;
          return (
            <Pressable
              key={t}
              accessibilityRole="tab"
              accessibilityState={{ selected: active }}
              style={[styles.tab, active && styles.tabActive]}
              onPress={() => {
                if (t !== 'inventaire') setPendingSlot(null);
                setTab(t);
              }}
            >
              <Text style={[styles.tabText, active && styles.tabTextActive]}>{HERO_TAB_LABELS[t]}</Text>
            </Pressable>
          );
        })}
      </View>

      <ToastBanner message={heroMsg ?? ''} variant={heroMsg?.includes('Erreur') ? 'error' : 'info'} />

      {tab === 'personnage' ? (
        <HeroPersonnagePanel
          classId={classId}
          pseudo={profile?.pseudo ?? 'Voyageur'}
          level={level}
          inLevelXp={inLevelXp}
          goldBalance={goldBalance}
          shards={shards}
          slots={eq}
          forged={forged}
          heroStats={heroStats}
          inv={inv}
          busy={busy}
          onEquipSlot={onEquipSlot}
          onUnequip={(slot) =>
            runHeroTx(async () => {
              const db = await getDb();
              const r = await unequipForgeSlot(db, slot as ForgeEquipSlot);
              if (r.ok) setPendingSlot(null);
              return r;
            })
          }
          onSelectTab={setTab}
        />
      ) : null}

      {tab === 'inventaire' ? (
        <>
          <HeroInventairePanel
            forged={forged}
            equipment={eq}
            inventory={inv}
            busy={busy}
            pendingSlot={pendingSlot}
            resaleByCatalog={resaleByCatalog}
            onEquip={(catalogId) =>
              runHeroTx(async () => {
                const db = await getDb();
                const r = await equipForgeItem(db, catalogId);
                if (r.ok) {
                  setPendingSlot(null);
                  setTab('personnage');
                }
                await listEquippedForgePieces(db);
                return r;
              })
            }
            onSell={(catalogId, expected: ForgeSellConfirmation) =>
              runHeroTx(async () => {
                const db = await getDb();
                return await confirmSellForgedEquipment(db, catalogId, expected);
              })
            }
            onToggleFavorite={(catalogId) =>
              run(async () => {
                const db = await getDb();
                const r = await toggleForgedFavorite(db, catalogId);
                setHeroMsg(r.message);
              })
            }
            onToggleProtected={(catalogId) =>
              run(async () => {
                const db = await getDb();
                const r = await toggleForgedProtected(db, catalogId);
                setHeroMsg(r.message);
              })
            }
            onClearPendingSlot={() => {
              setPendingSlot(null);
              setHeroMsg(null);
            }}
          />
        </>
      ) : null}

      {tab === 'competences' ? (
        <HeroCompetencesPanel
          classId={classId}
          board={skillBoard}
          busy={busy}
          pendingUnlock={pendingSkill}
          onConfirmUnlock={setPendingSkill}
          onUnlock={async (nodeId) => {
            const db = await getDb();
            const r = await confirmUnlockHeroSkill(db, classId, nodeId);
            setHeroMsg(r.message);
            if (r.ok) {
              if (!r.message.includes('déjà acquise')) playMilestoneConfirmFx();
              setSkillBoard(await getHeroSkillBoard(db, classId));
            }
            return r.ok;
          }}
        />
      ) : null}

    </TabScrollView>
  );
}