import { useCallback, useEffect, useMemo, useState } from 'react';
import { Text, View } from 'react-native';
import { Body, Button } from './ui';
import { spacing, typography, useThemedStyles } from './theme';
import { getDb } from '../data/db/client';
import * as achievementsRepo from '../data/db/repositories/lifestyleAchievementsRepo';
import {
  achievementConditionLabel,
  claimLifestyleAchievementStars,
  getAchievementProgress,
  listLifestyleAchievementFamilies,
  achievementStarTierIndex,
  type LifestyleAchievementFamily,
} from '../domain/services/lifestyleAchievementService';
import { lifestyleAchievementStarPoints } from '../domain/economy/lifestyleAchievementStarPolicy';
import type { LifestyleAchievementDef } from '../data/content/lifestyleAchievementsCatalog';
import { LIFESTYLE_PRODUCT } from '../config/lifestyleProduct';
import { flushLifestyleAchievementEvaluation } from '../domain/services/lifestyleAchievementEvalSchedule';

type UnlockState = Map<string, { unlockedAt: string; starsClaimedAt: string | null }>;

export function LifestyleAchievementFamiliesPanel() {
  const styles = useThemedStyles((colors) => ({
    family: {
      marginTop: spacing.md,
      padding: spacing.sm,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: colors.line,
      backgroundColor: colors.card,
    },
    familyTitle: { ...typography.subtitle, color: colors.ink, marginBottom: spacing.xs },
    tier: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: spacing.sm,
      paddingVertical: spacing.xs,
      borderTopWidth: 1,
      borderTopColor: colors.line,
    },
    tierTitle: { ...typography.caption, color: colors.ink, flex: 1 },
    tierMeta: { ...typography.caption, color: colors.muted },
    claimBtn: { minWidth: 120 },
  }));
  const families = useMemo(() => listLifestyleAchievementFamilies(), []);
  const [unlocks, setUnlocks] = useState<UnlockState>(new Map());
  const [progress, setProgress] = useState<Record<string, string>>({});
  const [busyId, setBusyId] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!LIFESTYLE_PRODUCT) return;
    const db = await getDb();
    await flushLifestyleAchievementEvaluation(db);
    const rows = await achievementsRepo.listUnlocks(db);
    const map = new Map(
      rows.map((r) => [r.achievementId, { unlockedAt: r.unlockedAt, starsClaimedAt: r.starsClaimedAt }]),
    );
    setUnlocks(map);
    const prog: Record<string, string> = {};
    for (const fam of families) {
      for (const tier of fam.tiers) {
        if (map.has(tier.id)) continue;
        const p = await getAchievementProgress(db, tier);
        prog[tier.id] = p.label;
      }
    }
    setProgress(prog);
  }, [families]);

  useEffect(() => {
    void load();
  }, [load]);

  const onClaim = async (def: LifestyleAchievementDef) => {
    setBusyId(def.id);
    setMsg(null);
    try {
      const db = await getDb();
      const ok = await claimLifestyleAchievementStars(db, def.id);
      const pts = lifestyleAchievementStarPoints(achievementStarTierIndex(def.id));
      setMsg(
        ok
          ? `Étoile récupérée : ${def.title}${pts > 0 ? ` (+${pts} pts)` : ''}`
          : 'Étoile déjà récupérée ou succès non atteint.',
      );
      await load();
    } finally {
      setBusyId(null);
    }
  };

  if (!LIFESTYLE_PRODUCT) {
    return <Body muted>Succès disponibles uniquement en produit Lifestyle.</Body>;
  }

  const renderTier = (def: LifestyleAchievementDef) => {
    const st = unlocks.get(def.id);
  const progLabel = progress[def.id] ?? achievementConditionLabel(def);
    return (
      <View key={def.id} style={styles.tier}>
        <View style={{ flex: 1 }}>
          <Text style={styles.tierTitle}>{def.title}</Text>
          <Text style={styles.tierMeta}>{st ? def.blurb : progLabel}</Text>
        </View>
        {st && !st.starsClaimedAt ? (
          <Button
            label={
              busyId === def.id
                ? '…'
                : `Récupérer +${lifestyleAchievementStarPoints(achievementStarTierIndex(def.id))} pts`
            }
            compact
            testID={`lifestyle-claim-star-${def.id}`}
            onPress={() => void onClaim(def)}
            disabled={busyId != null}
          />
        ) : st?.starsClaimedAt ? (
          <Text style={styles.tierMeta}>★ récupérée</Text>
        ) : (
          <Text style={styles.tierMeta}>En cours</Text>
        )}
      </View>
    );
  };

  return (
    <View>
      <Body muted>
        Paliers évolutifs par thème. Atteins un palier, puis récupère l’étoile pour créditer tes points motivation.
      </Body>
      {msg ? <Body muted>{msg}</Body> : null}
      {families.map((fam: LifestyleAchievementFamily) => (
        <View key={fam.familyId} style={styles.family}>
          <Text style={styles.familyTitle}>{fam.label}</Text>
          {fam.tiers.map((t) => renderTier(t))}
        </View>
      ))}
    </View>
  );
}