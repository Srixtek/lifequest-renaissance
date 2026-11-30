import { useCallback, useEffect, useRef, useState } from 'react';
import { Text, View } from 'react-native';
import { Body, Button, Chip } from './ui';
import { FantasyPanel } from './FantasyPanel';
import { spacing, typography, useThemedStyles } from './theme';
import type { ForgeFilterSlot } from '../data/content/forgeEquipmentCatalog';
import {
  confirmForgeCraft,
  confirmForgeUpgrade,
  getForgeEquipmentDashboard,
} from '../domain/services/forgeEquipmentService';
import { getDb } from '../data/db/client';
import { COMBAT_POTIONS } from '../data/content/combatPotions';
import { craftCombatPotion } from '../domain/services/potionService';
import { createId } from '../utils/id';
import type { CombatPotionId } from '../data/content/combatPotions';

type Props = {
  busy: boolean;
  onMessage: (msg: string) => void;
  onRefresh: () => Promise<void>;
};

export function ForgeEquipmentPanel({ busy, onMessage, onRefresh }: Props) {
  const styles = useThemedStyles((colors) => ({
    title: { ...typography.subtitle, color: colors.gold, marginBottom: spacing.xs },
    meta: { ...typography.caption, color: colors.muted, marginBottom: spacing.sm, lineHeight: 18 },
    filters: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs, marginBottom: spacing.sm },
    card: { marginBottom: spacing.sm },
    row: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs, marginTop: spacing.xs },
  }));

  const [filter, setFilter] = useState<ForgeFilterSlot>('all');
  const [dash, setDash] = useState<Awaited<ReturnType<typeof getForgeEquipmentDashboard>> | null>(null);
  const [confirmCraft, setConfirmCraft] = useState<string | null>(null);
  const [confirmUpgrade, setConfirmUpgrade] = useState<string | null>(null);
  const [confirmPotion, setConfirmPotion] = useState<CombatPotionId | null>(null);
  const potionCraftNonce = useRef<string | null>(null);

  const beginPotionConfirm = (id: CombatPotionId) => {
    potionCraftNonce.current = createId('pot');
    setConfirmPotion(id);
  };

  const cancelPotionConfirm = () => {
    potionCraftNonce.current = null;
    setConfirmPotion(null);
  };

  const load = useCallback(async () => {
    const db = await getDb();
    setDash(await getForgeEquipmentDashboard(db, filter));
  }, [filter]);

  useEffect(() => {
    load().catch(() => undefined);
  }, [load]);

  const run = async (fn: () => Promise<void>) => {
    try {
      await fn();
      await load();
      await onRefresh();
    } catch {
      onMessage('Erreur forge — réessaie.');
    }
  };

  if (!dash) return <Body muted>Chargement forge…</Body>;

  return (
    <View>
      <Text style={styles.title}>Forge d&apos;Eloria — équipement</Text>
      <Text style={styles.meta}>
        {dash.gold} or · {dash.shards} éclats · Forge niv. {dash.forgeLv} — revente possible depuis l&apos;onglet Héros (cycle d&apos;acquisition).
      </Text>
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
            onPress={() => {
              setFilter(f);
              getDb().then((db) => getForgeEquipmentDashboard(db, f).then(setDash));
            }}
          />
        ))}
      </View>
      {dash.recipes.map((r) => (
        <FantasyPanel key={r.catalogId} style={styles.card}>
          <Text style={styles.title}>
            {r.name} {r.owned ? `(+${r.upgradeLevel})` : ''} · {r.rarity}
          </Text>
          <Text style={styles.meta}>
            {r.statsPreview} · Prérequis : {r.prerequisiteText}
          </Text>
          {!r.owned ? (
            confirmCraft === r.catalogId ? (
              <View style={styles.row}>
                <Body>Forger pour {r.craftGold} or{r.craftShards ? ` et ${r.craftShards} éclats` : ''} ?</Body>
                <Button
                  label="Confirmer"
                  disabled={busy || !r.canCraft}
                  onPress={() =>
                    run(async () => {
                      const db = await getDb();
                      const res = await confirmForgeCraft(db, r.catalogId);
                      setConfirmCraft(null);
                      onMessage(res.message);
                    })
                  }
                  compact
                />
                <Button label="Annuler" variant="ghost" onPress={() => setConfirmCraft(null)} compact />
              </View>
            ) : (
              <Button
                label={
                  r.canCraft
                    ? `Forger · ${r.craftGold} or`
                    : `Forger · ${r.craftGold} or (conditions)`
                }
                disabled={busy || !r.canCraft}
                onPress={() => setConfirmCraft(r.catalogId)}
                compact
              />
            )
          ) : r.nextUpgradeCost != null ? (
            confirmUpgrade === r.catalogId ? (
              <View style={styles.row}>
                <Body>Améliorer +{r.upgradeLevel + 1} pour {r.nextUpgradeCost} or ?</Body>
                <Button
                  label="Confirmer"
                  disabled={busy || !r.canUpgrade}
                  onPress={() =>
                    run(async () => {
                      const db = await getDb();
                      const owned = dash.recipes.find((x) => x.catalogId === r.catalogId);
                      const res = await confirmForgeUpgrade(
                        db,
                        r.catalogId,
                        r.upgradeLevel,
                        owned?.acquisitionCycleId,
                      );
                      setConfirmUpgrade(null);
                      onMessage(res.message);
                    })
                  }
                  compact
                />
                <Button label="Annuler" variant="ghost" onPress={() => setConfirmUpgrade(null)} compact />
              </View>
            ) : (
              <Button
                label={
                  r.canUpgrade
                    ? `Améliorer · ${r.nextUpgradeCost} or`
                    : `Améliorer · ${r.nextUpgradeCost} or (or insuffisant)`
                }
                disabled={busy || !r.canUpgrade}
                onPress={() => setConfirmUpgrade(r.catalogId)}
                compact
              />
            )
          ) : (
            <Body muted>Amélioration maximale.</Body>
          )}
        </FantasyPanel>
      ))}
      <Text style={[styles.title, { marginTop: spacing.md }]}>Alchimie — potions</Text>
      <Text style={styles.meta}>3 usages max par combat (hors entraînement : inventaire simulé).</Text>
      {COMBAT_POTIONS.map((p) => (
        <FantasyPanel key={p.id} style={styles.card}>
          <Text style={styles.title}>{p.name}</Text>
          <Body muted>{p.description}</Body>
          <Text style={styles.meta}>
            {p.craftGold} or{p.craftShards ? ` · ${p.craftShards} éclats` : ''}
          </Text>
          {confirmPotion === p.id ? (
            <View style={styles.row}>
              <Body>
                Brasser {p.name} pour {p.craftGold} or{p.craftShards ? ` et ${p.craftShards} éclats` : ''} ?
              </Body>
              <Button
                label="Confirmer"
                compact
                disabled={busy}
                onPress={() =>
                  run(async () => {
                    const db = await getDb();
                    const nonce = potionCraftNonce.current ?? createId('pot');
                    const res = await craftCombatPotion(db, p.id, nonce);
                    cancelPotionConfirm();
                    onMessage(res.message);
                  })
                }
              />
              <Button label="Annuler" variant="ghost" compact onPress={cancelPotionConfirm} />
            </View>
          ) : (
            <Button label="Brasser" compact disabled={busy} onPress={() => beginPotionConfirm(p.id)} />
          )}
        </FantasyPanel>
      ))}
    </View>
  );
}