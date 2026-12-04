import { useCallback, useEffect, useRef, useState } from 'react';
import { FlatList, Text, View } from 'react-native';
import { Body, Button, Chip } from './ui';
import { spacing, typography, useThemedStyles } from './theme';
import { FORGE_RARITY_LABELS, type ForgeFilterSlot, type ForgeRarity } from '../data/content/forgeEquipmentCatalog';
import {
  confirmForgeCraft,
  confirmForgeUpgrade,
  getForgeEquipmentDashboard,
} from '../domain/services/forgeEquipmentService';
import { getDb } from '../data/db/client';
import { COMBAT_POTIONS, COMBAT_POTION_BY_ID, type CombatPotionId } from '../data/content/combatPotions';
import { craftCombatPotion } from '../domain/services/potionService';
import { createId } from '../utils/id';
import { ItemTile } from './ux/ItemTile';
import { DetailSheet } from './ux/DetailSheet';
import { EquipmentItemArt } from './art/equipment/EquipmentItemArt';
import { CombatPotionArt } from './art/equipment/CombatPotionArt';
import { useContainerGridColumns } from './ux/adaptiveGrid';
import { UXErrorState } from './ux/EmptyErrorStates';
import { kingdomUiLock } from '../state/kingdomUiLock';
import { friendlyDbError } from '../utils/dbErrors';
import { playMilestoneConfirmFx } from '../domain/services/milestoneConfirmFx';

type Props = {
  busy: boolean;
  onMessage: (msg: string) => void;
  onRefresh: () => Promise<void>;
  /** Capture QA sans SQLite (V1-10H-R4). */
  previewDashboard?: Awaited<ReturnType<typeof getForgeEquipmentDashboard>> | null;
  resolvePreviewDashboard?: (filter: ForgeFilterSlot) => Awaited<ReturnType<typeof getForgeEquipmentDashboard>>;
};

type ForgeTab = 'equipment' | 'potions';

export function ForgeEquipmentPanel({ busy, onMessage, onRefresh, previewDashboard, resolvePreviewDashboard }: Props) {
  const { columns, onGridLayout } = useContainerGridColumns();
  const styles = useThemedStyles((colors) => ({
    title: { ...typography.subtitle, color: colors.gold, marginBottom: spacing.xs },
    meta: { ...typography.caption, color: colors.muted, marginBottom: spacing.sm, lineHeight: 18 },
    filters: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs, marginBottom: spacing.sm },
    tabRow: { flexDirection: 'row', gap: spacing.xs, marginBottom: spacing.sm },
  }));

  const [tab, setTab] = useState<ForgeTab>('equipment');
  const [filter, setFilter] = useState<ForgeFilterSlot>('all');
  const [dash, setDash] = useState<Awaited<ReturnType<typeof getForgeEquipmentDashboard>> | null>(null);
  const [detailRecipe, setDetailRecipe] = useState<string | null>(null);
  const [detailPotion, setDetailPotion] = useState<CombatPotionId | null>(null);
  const [confirmCraft, setConfirmCraft] = useState(false);
  const [confirmUpgrade, setConfirmUpgrade] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [loadBusy, setLoadBusy] = useState(false);
  const potionCraftNonce = useRef<string | null>(null);

  const load = useCallback(async () => {
    if (resolvePreviewDashboard) {
      setDash(resolvePreviewDashboard(filter));
      setLoadError(null);
      setLoadBusy(false);
      return;
    }
    if (previewDashboard != null) {
      setDash(previewDashboard);
      setLoadError(null);
      setLoadBusy(false);
      return;
    }
    setLoadBusy(true);
    setLoadError(null);
    try {
      const db = await getDb();
      setDash(await getForgeEquipmentDashboard(db, filter));
    } catch (err) {
      setLoadError(friendlyDbError(err));
      setDash(null);
    } finally {
      setLoadBusy(false);
    }
  }, [filter, previewDashboard, resolvePreviewDashboard]);

  useEffect(() => {
    void load();
  }, [load]);

  const run = async (fn: () => Promise<void>) => {
    if (busy || !kingdomUiLock.tryAcquire()) return;
    try {
      await fn();
    } catch (err) {
      onMessage(friendlyDbError(err));
      kingdomUiLock.release();
      return;
    }
    try {
      await load();
      await onRefresh();
    } catch (err) {
      onMessage(`Action enregistrée · ${friendlyDbError(err)}`);
      try {
        await load();
      } catch {
        /* keep dash */
      }
    } finally {
      kingdomUiLock.release();
    }
  };

  if (loadError) {
    return (
      <UXErrorState title="Forge indisponible" message={loadError} onRetry={() => void load()} retrying={loadBusy} />
    );
  }

  if (!dash) return <Body muted>Chargement forge…</Body>;

  const recipe = detailRecipe ? dash.recipes.find((r) => r.catalogId === detailRecipe) ?? null : null;
  const potionDef = detailPotion ? COMBAT_POTION_BY_ID[detailPotion] : null;

  return (
    <View onLayout={({ nativeEvent }) => onGridLayout(nativeEvent.layout.width)}>
      <Text style={styles.title}>Atelier</Text>
      <Text style={styles.meta}>
        {dash.gold} or · {dash.shards} éclats · Forge niv. {dash.forgeLv} — revente depuis l&apos;inventaire héros.
      </Text>
      <View style={styles.tabRow}>
        <Chip label="Équipements" selected={tab === 'equipment'} onPress={() => setTab('equipment')} />
        <Chip label="Potions" selected={tab === 'potions'} onPress={() => setTab('potions')} />
      </View>

      {tab === 'equipment' ? (
        <>
          <View style={styles.filters}>
            {(['all', 'hand', 'body', 'trinket', 'head', 'feet'] as const).map((f) => (
              <Chip
                key={f}
                label={
                  f === 'all'
                    ? 'Tout'
                    : f === 'hand'
                      ? 'Armes'
                      : f === 'body'
                        ? 'Armures'
                        : f === 'trinket'
                          ? 'Charmes'
                          : f === 'head'
                            ? 'Tête'
                            : 'Pieds'
                }
                selected={filter === f}
                onPress={() => setFilter(f)}
              />
            ))}
          </View>
          <FlatList
            data={dash.recipes}
            key={columns}
            numColumns={columns}
            scrollEnabled={false}
            keyExtractor={(r) => r.catalogId}
            columnWrapperStyle={columns > 1 ? { gap: spacing.xs, marginBottom: spacing.xs } : undefined}
            renderItem={({ item: r }) => (
              <View style={{ flex: 1, maxWidth: columns > 1 ? `${100 / columns}%` : '100%' }}>
                <ItemTile
                  label={r.name}
                  sublabel={r.owned ? `+${r.upgradeLevel}` : FORGE_RARITY_LABELS[r.rarity as ForgeRarity]}
                  badge={r.owned ? 'Possédé' : undefined}
                  art={<EquipmentItemArt catalogId={r.catalogId} size={46} />}
                  onPress={() => {
                    setConfirmCraft(false);
                    setConfirmUpgrade(false);
                    setDetailRecipe(r.catalogId);
                  }}
                  testID={`forge-tile-${r.catalogId}`}
                />
              </View>
            )}
          />
        </>
      ) : (
        <FlatList
          data={COMBAT_POTIONS}
          numColumns={columns}
          scrollEnabled={false}
          keyExtractor={(p) => p.id}
          columnWrapperStyle={columns > 1 ? { gap: spacing.xs, marginBottom: spacing.xs } : undefined}
          renderItem={({ item: p }) => (
            <View style={{ flex: 1, maxWidth: columns > 1 ? `${100 / columns}%` : '100%' }}>
              <ItemTile
                compact
                label={p.name}
                sublabel={`${p.craftGold} or`}
                badge="Potion"
                art={<CombatPotionArt potionId={p.id} size={42} />}
                onPress={() => {
                  potionCraftNonce.current = null;
                  setDetailPotion(p.id);
                }}
                testID={`forge-potion-${p.id}`}
              />
            </View>
          )}
        />
      )}

      {recipe ? (
        <DetailSheet
          visible
          title={recipe.name}
          subtitle={recipe.owned ? `Niveau +${recipe.upgradeLevel}` : FORGE_RARITY_LABELS[recipe.rarity as ForgeRarity]}
          onClose={() => {
            setDetailRecipe(null);
            setConfirmCraft(false);
            setConfirmUpgrade(false);
          }}
          actions={[
            ...(!recipe.owned
              ? [
                  {
                    label: confirmCraft
                      ? `Confirmer forger (${recipe.craftGold} or)`
                      : `Forger · ${recipe.craftGold} or`,
                    disabled: busy || !recipe.canCraft,
                    onPress: () => {
                      if (!confirmCraft) {
                        setConfirmCraft(true);
                        return;
                      }
                      void run(async () => {
                        const db = await getDb();
                        const res = await confirmForgeCraft(db, recipe.catalogId);
                        onMessage(res.message);
                        if (res.ok) {
                          playMilestoneConfirmFx();
                          setDetailRecipe(null);
                          setConfirmCraft(false);
                        } else {
                          setConfirmCraft(false);
                        }
                      });
                    },
                  },
                ]
              : recipe.nextUpgradeCost != null
                ? [
                    {
                      label: confirmUpgrade
                        ? `Confirmer +${recipe.upgradeLevel + 1}`
                        : `Améliorer · ${recipe.nextUpgradeCost} or`,
                      variant: 'secondary' as const,
                      disabled: busy || !recipe.canUpgrade,
                      onPress: () => {
                        if (!confirmUpgrade) {
                          setConfirmUpgrade(true);
                          return;
                        }
                        void run(async () => {
                          const db = await getDb();
                          const owned = dash.recipes.find((x) => x.catalogId === recipe.catalogId);
                          const res = await confirmForgeUpgrade(
                            db,
                            recipe.catalogId,
                            recipe.upgradeLevel,
                            owned?.acquisitionCycleId,
                          );
                          onMessage(res.message);
                          if (res.ok) {
                            playMilestoneConfirmFx();
                            setDetailRecipe(null);
                            setConfirmUpgrade(false);
                          } else {
                            setConfirmUpgrade(false);
                          }
                        });
                      },
                    },
                  ]
                : [
                    {
                      label: 'Niveau max',
                      disabled: true,
                      onPress: () => undefined,
                    },
                  ]),
          ]}
        >
          <EquipmentItemArt catalogId={recipe.catalogId} size={72} />
          <Body muted>{recipe.statsPreview}</Body>
          <Body muted>Prérequis : {recipe.prerequisiteText}</Body>
        </DetailSheet>
      ) : null}

      {potionDef && detailPotion ? (
        <DetailSheet
          visible
          title={potionDef.name}
          subtitle={`${potionDef.craftGold} or${potionDef.craftShards ? ` · ${potionDef.craftShards} éclats` : ''}`}
          onClose={() => {
            setDetailPotion(null);
            potionCraftNonce.current = null;
          }}
          actions={[
            {
              label: 'Brasser',
              disabled: busy,
              onPress: () => {
                void run(async () => {
                  const db = await getDb();
                  const nonce = potionCraftNonce.current ?? createId('pot');
                  potionCraftNonce.current = nonce;
                  const res = await craftCombatPotion(db, detailPotion, nonce);
                  onMessage(res.message);
                  if (res.ok) {
                    setDetailPotion(null);
                    potionCraftNonce.current = null;
                  }
                });
              },
            },
          ]}
        >
          <Body muted>{potionDef.description}</Body>
          <Body>3 usages max par combat.</Body>
        </DetailSheet>
      ) : null}
    </View>
  );
}