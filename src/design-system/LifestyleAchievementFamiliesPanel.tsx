import { useCallback, useEffect, useMemo, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { Body, Button } from './ui';
import { spacing, typography, useThemedStyles } from './theme';
import { MasterpieceFilterChip } from './masterpiece/MasterpieceFilterChip';
import { MasterpieceMetricTile } from './masterpiece/MasterpieceMetricTile';
import { MasterpieceCard } from './masterpiece/MasterpieceCard';
import { useMasterpieceSemanticTokens } from './masterpiece/semanticTokens';
import { getDb } from '../data/db/client';
import * as achievementsRepo from '../data/db/repositories/lifestyleAchievementsRepo';
import {
  achievementConditionLabel,
  claimLifestyleAchievementStars,
  getAchievementProgress,
  listLifestyleAchievementFamilies,
  tierTitleInFamily,
  type LifestyleAchievementFamily,
} from '../domain/services/lifestyleAchievementService';
import { lifestyleAchievementStarPointsForAchievement } from '../domain/economy/lifestyleAchievementStarPolicy';
import type { LifestyleAchievementDef } from '../data/content/lifestyleAchievementsCatalog';
import { LIFESTYLE_PRODUCT } from '../config/lifestyleProduct';
import { flushLifestyleAchievementEvaluation } from '../domain/services/lifestyleAchievementEvalSchedule';

type UnlockState = Map<string, { unlockedAt: string; starsClaimedAt: string | null }>;

type TierStatus = 'in_progress' | 'claimable' | 'claimed' | 'locked';

type AchievementFilter = 'all' | 'in_progress' | 'unlocked' | 'claimable' | 'claimed';

function tierStatus(def: LifestyleAchievementDef, unlocks: UnlockState, satisfied: boolean): TierStatus {
  const st = unlocks.get(def.id);
  if (st?.starsClaimedAt) return 'claimed';
  if (st && !st.starsClaimedAt) return 'claimable';
  if (satisfied) return 'claimable';
  return 'in_progress';
}

export function LifestyleAchievementFamiliesPanel() {
  const semantic = useMasterpieceSemanticTokens();
  const styles = useThemedStyles((colors) => ({
    summaryRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: spacing.xs,
      justifyContent: 'space-between',
      marginTop: spacing.sm,
      marginBottom: spacing.md,
    },
    filterRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: spacing.xs,
      marginBottom: spacing.md,
      zIndex: 1,
    },
    familyHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
    familyTitle: {
      ...typography.subtitle,
      color: semantic.text.primary,
      marginBottom: spacing.xs,
      flex: 1,
    },
    tier: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      justifyContent: 'space-between',
      gap: spacing.sm,
      paddingVertical: spacing.xs,
      borderTopWidth: 1,
      borderTopColor: colors.line,
    },
    tierTitle: { ...typography.caption, color: semantic.text.primary, flex: 1, flexShrink: 1, minWidth: 0 },
    tierMeta: { ...typography.caption, color: semantic.text.secondary },
    claimBtn: { flexShrink: 0, maxWidth: '46%' },
    expandHint: { ...typography.caption, color: colors.ember, fontWeight: '700' },
  }));
  const families = useMemo(() => listLifestyleAchievementFamilies(), []);
  const [unlocks, setUnlocks] = useState<UnlockState>(new Map());
  const [progress, setProgress] = useState<Record<string, string>>({});
  const [satisfiedMap, setSatisfiedMap] = useState<Record<string, boolean>>({});
  const [busyId, setBusyId] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [filter, setFilter] = useState<AchievementFilter>('all');
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});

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
    const sat: Record<string, boolean> = {};
    for (const fam of families) {
      for (const tier of fam.tiers) {
        if (map.has(tier.id)) continue;
        const p = await getAchievementProgress(db, tier);
        prog[tier.id] = p.label;
        sat[tier.id] = p.satisfied;
      }
    }
    setProgress(prog);
    setSatisfiedMap(sat);
  }, [families]);

  useEffect(() => {
    void load();
  }, [load]);

  const stats = useMemo(() => {
    let claimable = 0;
    let claimed = 0;
    let inProgress = 0;
    for (const fam of families) {
      for (const tier of fam.tiers) {
        const st = unlocks.get(tier.id);
        if (st?.starsClaimedAt) claimed += 1;
        else if (st && !st.starsClaimedAt) claimable += 1;
        else if (satisfiedMap[tier.id]) claimable += 1;
        else inProgress += 1;
      }
    }
    return { claimable, claimed, inProgress, total: families.reduce((n, f) => n + f.tiers.length, 0) };
  }, [families, unlocks, satisfiedMap]);

  const onClaim = async (def: LifestyleAchievementDef) => {
    setBusyId(def.id);
    setMsg(null);
    try {
      const db = await getDb();
      const ok = await claimLifestyleAchievementStars(db, def.id);
      const pts = lifestyleAchievementStarPointsForAchievement(def.id);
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

  const tierMatchesFilter = (def: LifestyleAchievementDef): boolean => {
    const st = unlocks.get(def.id);
    const status = tierStatus(def, unlocks, satisfiedMap[def.id] ?? false);
    if (filter === 'all') return true;
    if (filter === 'claimable') return status === 'claimable';
    if (filter === 'claimed') return status === 'claimed';
    if (filter === 'unlocked') return status === 'claimable' || status === 'claimed';
    if (filter === 'in_progress') return status === 'in_progress' || status === 'locked';
    return true;
  };

  if (!LIFESTYLE_PRODUCT) {
    return <Body muted>Succès disponibles uniquement en produit Lifestyle.</Body>;
  }

  const renderTier = (def: LifestyleAchievementDef, familyLabel: string) => {
    const st = unlocks.get(def.id);
    const progLabel = progress[def.id] ?? achievementConditionLabel(def);
    const status = tierStatus(def, unlocks, satisfiedMap[def.id] ?? false);
    const tierTitle = tierTitleInFamily(def, familyLabel);
    return (
      <View key={def.id} style={styles.tier} testID={`lifestyle-tier-${def.id}`}>
        <View style={{ flex: 1 }}>
          <Text style={styles.tierTitle}>{tierTitle}</Text>
          <Text style={styles.tierMeta}>{st ? def.blurb : progLabel}</Text>
        </View>
        {status === 'claimable' ? (
          <View style={styles.claimBtn}>
            <Button
              label={
                busyId === def.id
                  ? '…'
                  : `Récupérer +${lifestyleAchievementStarPointsForAchievement(def.id)} pts`
              }
              compact
              testID={`lifestyle-claim-star-${def.id}`}
              onPress={() => void onClaim(def)}
              disabled={busyId != null}
            />
          </View>
        ) : status === 'claimed' ? (
          <Text style={styles.tierMeta}>★ récupérée</Text>
        ) : (
          <Text style={styles.tierMeta}>En cours</Text>
        )}
      </View>
    );
  };

  const filters: Array<{ id: AchievementFilter; label: string }> = [
    { id: 'all', label: 'Tous' },
    { id: 'in_progress', label: 'En cours' },
    { id: 'unlocked', label: 'Débloqués' },
    { id: 'claimable', label: 'À récupérer' },
    { id: 'claimed', label: 'Récupérés' },
  ];

  return (
    <View testID="lifestyle-achievement-families">
      <Body muted>
        Collection évolutive par familles. Débloque un palier, puis récupère l’étoile une seule fois.
      </Body>
      <View style={styles.summaryRow}>
        <View style={{ flex: 1, minWidth: 0 }}>
          <MasterpieceMetricTile label="Paliers" value={`${stats.claimed} / ${stats.total}`} hint="Récupérés" />
        </View>
        <View style={{ flex: 1, minWidth: 0 }}>
          <MasterpieceMetricTile
            label="À récupérer"
            value={String(stats.claimable)}
            accent={stats.claimable > 0}
          />
        </View>
        <View style={{ flex: 1, minWidth: 0 }}>
          <MasterpieceMetricTile label="En cours" value={String(stats.inProgress)} />
        </View>
      </View>
      <View style={styles.filterRow}>
        {filters.map((f) => (
          <MasterpieceFilterChip
            key={f.id}
            label={f.label}
            selected={filter === f.id}
            onPress={() => setFilter(f.id)}
            testID={`lifestyle-achievement-filter-${f.id}`}
          />
        ))}
      </View>
      {msg ? (
        <Body muted testID="lifestyle-claim-ack">
          {msg}
        </Body>
      ) : null}
      {families.map((fam: LifestyleAchievementFamily) => {
        const visibleTiers = fam.tiers.filter(tierMatchesFilter);
        if (visibleTiers.length === 0) return null;
        const hasClaimable = fam.tiers.some((t) => {
          const st = unlocks.get(t.id);
          return (st && !st.starsClaimedAt) || satisfiedMap[t.id];
        });
        const hasClaimed = fam.tiers.some((t) => unlocks.get(t.id)?.starsClaimedAt);
        const isOpen = expanded[fam.familyId] ?? (filter !== 'all' || hasClaimable || hasClaimed);
        return (
          <MasterpieceCard
            key={fam.familyId}
            accentBorderColor={hasClaimable ? semantic.accent.reward : semantic.border.strong}
            style={{ marginBottom: spacing.sm }}
          >
            <Pressable
              accessibilityRole="button"
              onPress={() => setExpanded((e) => ({ ...e, [fam.familyId]: !isOpen }))}
              style={styles.familyHead}
            >
              <Text style={styles.familyTitle} numberOfLines={2}>
                {fam.label}
              </Text>
              <Text style={styles.expandHint}>{isOpen ? '▾' : '▸'} {visibleTiers.length} palier(s)</Text>
            </Pressable>
            {isOpen ? visibleTiers.map((t) => renderTier(t, fam.label)) : null}
          </MasterpieceCard>
        );
      })}
    </View>
  );
}