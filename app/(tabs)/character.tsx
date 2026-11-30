import { useCallback, useState } from 'react';
import { Text, View, StyleSheet } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { Body, TabScrollView } from '@/src/design-system/ui';
import { spacing, typography, useThemedStyles } from '@/src/design-system/theme';
import { FantasyPanel } from '@/src/design-system/FantasyPanel';
import { ProgressBar } from '@/src/design-system/ProgressBar';
import { HeroPortraitArt } from '@/src/design-system/art/HeroPortraitArt';
import { useAppStore } from '@/src/state/appStore';
import { getDb } from '@/src/data/db/client';
import { listEquipment, listInventory } from '@/src/data/db/repositories/rpgRepo';
import { ITEMS } from '@/src/data/content/items';
import { FORGE_EQUIPMENT_BY_ID, effectiveForgeStats } from '@/src/data/content/forgeEquipmentCatalog';
import * as forgeEquipmentRepo from '@/src/data/db/repositories/forgeEquipmentRepo';
import {
  equipForgeItem,
  unequipForgeSlot,
} from '@/src/domain/services/forgeEquipmentService';
import { friendlyDbError } from '@/src/utils/dbErrors';
import { Button } from '@/src/design-system/ui';
import { CLASSES } from '@/src/data/content/classes';
import { XP_PER_LEVEL } from '@/src/domain/rules/xp';
import type { ClassId, EquipmentSlot, InventoryItem } from '@/src/domain/models/types';

const SLOT_LABELS: Record<string, string> = {
  weapon: 'Arme',
  armor: 'Armure',
  trinket: 'Charme',
};

export default function CharacterScreen() {
  const styles = useThemedStyles((colors) => ({
  heroRow: { flexDirection: 'row', gap: spacing.md, alignItems: 'flex-start' },
  heroMeta: { flex: 1, minWidth: 0 },
  pseudo: { ...typography.title, color: colors.ink },
  classLine: { ...typography.caption, color: colors.muted, marginBottom: spacing.xs },
  themeLine: { ...typography.caption, color: colors.gold, marginTop: spacing.xs },
  resourceRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginTop: spacing.sm },
  resourceCard: { flex: 1, minWidth: 128, marginTop: 0 },
  resourceKicker: { ...typography.label, color: colors.gold, marginBottom: spacing.xs },
  shardKicker: { color: colors.emeraldBright },
  goldValue: { ...typography.hero, color: colors.goldBright, fontSize: 22 },
  shardValue: { ...typography.hero, color: colors.emeraldBright, fontSize: 22 },
  section: { ...typography.label, color: colors.gold, marginTop: spacing.md, marginBottom: spacing.sm },
  sectionMuted: { color: colors.muted },
  slotCard: { marginBottom: spacing.sm },
  slotLabel: { ...typography.caption, color: colors.copper, fontWeight: '700', marginBottom: 4 },
  itemName: { ...typography.subtitle, color: colors.ink },
  invCard: { marginBottom: spacing.sm },
  invHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: spacing.sm },
  qty: { ...typography.subtitle, color: colors.gold },
  hint: { ...typography.caption, color: colors.muted, lineHeight: 18 },
}));

  const profile = useAppStore((s) => s.profile);
  const character = useAppStore((s) => s.character);
  const goldBalance = useAppStore((s) => s.goldBalance);
  const [inv, setInv] = useState<InventoryItem[]>([]);
  const [eq, setEq] = useState<EquipmentSlot[]>([]);
  const [forged, setForged] = useState<Awaited<ReturnType<typeof forgeEquipmentRepo.listForgedEquipment>>>([]);
  const [heroMsg, setHeroMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const reload = useCallback(async () => {
    const db = await getDb();
    setInv(await listInventory(db));
    setEq(await listEquipment(db));
    setForged(await forgeEquipmentRepo.listForgedEquipment(db));
  }, []);

  useFocusEffect(
    useCallback(() => {
      reload().catch(() => undefined);
    }, [reload]),
  );

  const classDef = CLASSES.find((c) => c.id === profile?.classId);
  const className = classDef?.name ?? profile?.classId;
  const classId = (profile?.classId ?? 'rodeur') as ClassId;
  const level = character?.level ?? 1;
  const totalXp = character?.totalXp ?? 0;
  const inLevelXp = totalXp - (level - 1) * XP_PER_LEVEL;
  const shards = character?.shards ?? 0;

  return (
    <TabScrollView>
        <Body muted>Équipement, réserve et progression — données déjà en jeu.</Body>

        <FantasyPanel accent style={{ marginTop: spacing.sm }}>
          <View style={styles.heroRow}>
            <HeroPortraitArt classId={classId} size={88} />
            <View style={styles.heroMeta}>
              <Text style={styles.pseudo}>{profile?.pseudo ?? 'Voyageur'}</Text>
              <Text style={styles.classLine}>
                {className} · Niveau {level}
              </Text>
              <ProgressBar
                progress={inLevelXp / XP_PER_LEVEL}
                label={`${Math.round(inLevelXp)} / ${XP_PER_LEVEL} XP vers le niveau ${level + 1}`}
                height={10}
              />
              {classDef ? (
                <Text style={styles.themeLine} numberOfLines={2}>
                  {classDef.theme}
                </Text>
              ) : null}
            </View>
          </View>
        </FantasyPanel>

        {heroMsg ? <Body muted>{heroMsg}</Body> : null}
        <Text style={styles.section}>Équipement</Text>
        {eq.length === 0 ? (
          <FantasyPanel>
            <Body muted>Aucun emplacement enregistré pour l&apos;instant.</Body>
          </FantasyPanel>
        ) : (
          eq.map((s) => {
            const forgeDef = s.itemId ? FORGE_EQUIPMENT_BY_ID[s.itemId] : null;
            const item = s.itemId ? ITEMS[s.itemId] : null;
            const forgedRow = s.itemId ? forged.find((f) => f.catalogId === s.itemId) : null;
            const forgeStats = forgeDef && forgedRow ? effectiveForgeStats(forgeDef, forgedRow.upgradeLevel) : null;
            return (
              <FantasyPanel key={s.slot} style={styles.slotCard}>
                <Text style={styles.slotLabel}>{SLOT_LABELS[s.slot] ?? s.slot}</Text>
                {forgeDef && forgedRow ? (
                  <>
                    <Text style={styles.itemName}>
                      {forgeDef.name} (+{forgedRow.upgradeLevel})
                    </Text>
                    <Text style={styles.hint}>
                      {[
                        forgeStats?.attack ? `+${forgeStats.attack} attaque` : null,
                        forgeStats?.hp ? `+${forgeStats.hp} PV` : null,
                        forgeStats?.defense ? `+${forgeStats.defense} déf.` : null,
                        forgeStats?.concentration ? `+${forgeStats.concentration} conc.` : null,
                      ]
                        .filter(Boolean)
                        .join(' · ') || forgeDef.description}
                    </Text>
                    <Button
                      label="Retirer"
                      variant="ghost"
                      compact
                      disabled={busy}
                      onPress={async () => {
                        setBusy(true);
                        try {
                          const db = await getDb();
                          const r = await unequipForgeSlot(db, s.slot as 'hand' | 'body' | 'trinket');
                          setHeroMsg(r.message);
                          await reload();
                        } catch (e) {
                          setHeroMsg(friendlyDbError(e));
                        } finally {
                          setBusy(false);
                        }
                      }}
                    />
                  </>
                ) : item ? (
                  <>
                    <Text style={styles.itemName}>{item.name}</Text>
                    <Text style={styles.hint}>{item.description ?? item.usefulEffect ?? ''}</Text>
                  </>
                ) : (
                  <Body muted>Emplacement vide — forge un objet au Royaume.</Body>
                )}
              </FantasyPanel>
            );
          })
        )}

        {forged.length > 0 ? (
          <>
            <Text style={styles.section}>Forge — inventaire</Text>
            {forged.map((f) => {
              const def = FORGE_EQUIPMENT_BY_ID[f.catalogId];
              if (!def) return null;
              const equipped = eq.some((s) => s.itemId === f.catalogId);
              const st = effectiveForgeStats(def, f.upgradeLevel);
              return (
                <FantasyPanel key={f.catalogId} style={styles.invCard}>
                  <View style={styles.invHeader}>
                    <Text style={styles.itemName}>
                      {def.name} (+{f.upgradeLevel})
                    </Text>
                  </View>
                  <Text style={styles.hint}>
                    {def.slot === 'hand' ? 'Arme' : def.slot === 'body' ? 'Armure' : 'Charme'} ·{' '}
                    {[
                      st.attack ? `+${st.attack} att` : null,
                      st.hp ? `+${st.hp} PV` : null,
                      st.defense ? `+${st.defense} déf` : null,
                    ]
                      .filter(Boolean)
                      .join(' · ')}
                  </Text>
                  <Button
                    label={equipped ? 'Équipé' : 'Équiper'}
                    variant={equipped ? 'secondary' : 'primary'}
                    compact
                    disabled={busy || equipped}
                    onPress={async () => {
                      setBusy(true);
                      try {
                        const db = await getDb();
                        const r = await equipForgeItem(db, f.catalogId);
                        setHeroMsg(r.message);
                        await reload();
                      } catch (e) {
                        setHeroMsg(friendlyDbError(e));
                      } finally {
                        setBusy(false);
                      }
                    }}
                  />
                </FantasyPanel>
              );
            })}
          </>
        ) : null}

        <View style={styles.resourceRow}>
          <FantasyPanel style={styles.resourceCard}>
            <Text style={styles.resourceKicker}>Or</Text>
            <Text style={styles.goldValue}>{goldBalance}</Text>
            <Text style={styles.hint}>Quêtes · forge du bastion</Text>
          </FantasyPanel>
          <FantasyPanel style={styles.resourceCard}>
            <Text style={[styles.resourceKicker, styles.shardKicker]}>Éclats</Text>
            <Text style={styles.shardValue}>{shards}</Text>
            <Text style={styles.hint}>Camp · distinct de l&apos;or</Text>
          </FantasyPanel>
        </View>

        <Text style={styles.section}>Inventaire</Text>
        {inv.length === 0 ? (
          <FantasyPanel>
            <Body muted>Sac vide. Les objets utiles apparaîtront ici quand tu en obtiendras en jeu.</Body>
          </FantasyPanel>
        ) : (
          inv.map((i) => {
            const def = ITEMS[i.itemId];
            return (
              <FantasyPanel key={i.id} style={styles.invCard}>
                <View style={styles.invHeader}>
                  <Text style={styles.itemName}>{def?.name ?? i.itemId}</Text>
                  <Text style={styles.qty}>×{i.quantity}</Text>
                </View>
                {def?.usefulEffect ? <Text style={styles.hint}>Effet : {def.usefulEffect}</Text> : null}
              </FantasyPanel>
            );
          })
        )}

        <Text style={[styles.section, styles.sectionMuted]}>Camp · niveau {character?.campLevel ?? 0}</Text>
        <Body muted>Améliore le camp depuis l&apos;accueil pour débloquer les prochaines étapes d&apos;Eloria.</Body>
    </TabScrollView>
  );
}
