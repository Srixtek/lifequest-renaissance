import { useCallback, useEffect, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { Body } from './ui';
import { spacing, typography, useThemedStyles } from './theme';
import {
  LIFESTYLE_ACHIEVEMENTS,
  LIFESTYLE_ACHIEVEMENT_CATEGORY_LABELS,
} from '../data/content/lifestyleAchievementsCatalog';
import { getDb } from '../data/db/client';
import * as achievementsRepo from '../data/db/repositories/lifestyleAchievementsRepo';
import { LIFESTYLE_PRODUCT } from '../config/lifestyleProduct';
import {
  achievementConditionLabel,
  getAchievementProgress,
  listUpcomingAchievements,
  type AchievementProgress,
} from '../domain/services/lifestyleAchievementService';

type UnlockMap = Map<string, { unlockedAt: string }>;

export function LifestyleUpcomingAchievements() {
  const styles = useThemedStyles((colors) => ({
    row: { marginTop: spacing.xs, gap: spacing.xs },
    line: { ...typography.caption, color: colors.ink },
    muted: { color: colors.muted },
  }));
  const [items, setItems] = useState<Array<{ title: string; label: string }>>([]);

  const load = useCallback(async () => {
    if (!LIFESTYLE_PRODUCT) return;
    const db = await getDb();
    const upcoming = await listUpcomingAchievements(db, 4);
    setItems(
      upcoming.map(({ def, progress }) => ({
        title: def.title,
        label: progress.label,
      })),
    );
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  if (!LIFESTYLE_PRODUCT || items.length === 0) return null;

  return (
    <View style={styles.row}>
      <Body muted>Prochains succès</Body>
      {items.map((it) => (
        <Text key={it.title} style={styles.line}>
          {it.title} — <Text style={styles.muted}>{it.label}</Text>
        </Text>
      ))}
    </View>
  );
}

export function LifestyleAchievementsGrid({ compact = false, showProgress = false }: { compact?: boolean; showProgress?: boolean }) {
  const styles = useThemedStyles((colors) => ({
    grid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs, marginTop: spacing.xs },
    cell: {
      width: compact ? '31%' : '23%',
      minWidth: compact ? 96 : 72,
      padding: spacing.xs,
      borderRadius: 10,
      borderWidth: 1,
      borderColor: colors.line,
      backgroundColor: colors.card,
    },
    cellOn: { borderColor: colors.success, backgroundColor: colors.mist },
    title: { ...typography.caption, fontSize: 10, color: colors.ink },
    meta: { ...typography.caption, fontSize: 9, color: colors.muted, marginTop: 2 },
    locked: { opacity: 0.45 },
    cat: { ...typography.caption, fontSize: 8, color: colors.muted, marginTop: 1 },
  }));
  const [unlocked, setUnlocked] = useState<UnlockMap>(new Map());
  const [progressById, setProgressById] = useState<Record<string, AchievementProgress>>({});

  const load = useCallback(async () => {
    if (!LIFESTYLE_PRODUCT) return;
    const db = await getDb();
    const rows = await achievementsRepo.listUnlocks(db);
    const map = new Map(rows.map((r) => [r.achievementId, { unlockedAt: r.unlockedAt }]));
    setUnlocked(map);
    if (showProgress) {
      const prog: Record<string, AchievementProgress> = {};
      for (const def of LIFESTYLE_ACHIEVEMENTS) {
        if (map.has(def.id)) continue;
        prog[def.id] = await getAchievementProgress(db, def);
      }
      setProgressById(prog);
    }
  }, [showProgress]);

  useEffect(() => {
    void load();
  }, [load]);

  if (!LIFESTYLE_PRODUCT) return null;

  const total = LIFESTYLE_ACHIEVEMENTS.length;
  const count = unlocked.size;

  return (
    <View>
      <Body muted>
        Succès {count}/{total} — sans points, conservés dans les sauvegardes.
      </Body>
      <LifestyleUpcomingAchievements />
      <View style={styles.grid}>
        {LIFESTYLE_ACHIEVEMENTS.map((a) => {
          const on = unlocked.get(a.id);
          const prog = progressById[a.id];
          return (
            <View key={a.id} style={[styles.cell, on && styles.cellOn, !on && styles.locked]}>
              <Text style={styles.title} numberOfLines={2}>
                {on ? '✓ ' : ''}
                {a.title}
              </Text>
              <Text style={styles.cat} numberOfLines={1}>
                {LIFESTYLE_ACHIEVEMENT_CATEGORY_LABELS[a.category]}
              </Text>
              {on ? (
                <Text style={styles.meta} numberOfLines={1}>
                  {new Date(on.unlockedAt).toLocaleDateString('fr-FR')}
                </Text>
              ) : showProgress && prog ? (
                <Text style={styles.meta} numberOfLines={1}>
                  {prog.label}
                </Text>
              ) : (
                <Text style={styles.meta} numberOfLines={2}>
                  {achievementConditionLabel(a)}
                </Text>
              )}
            </View>
          );
        })}
      </View>
    </View>
  );
}