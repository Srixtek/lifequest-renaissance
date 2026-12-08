import { useCallback, useEffect, useState } from 'react';
import { Text, View } from 'react-native';
import { Body } from './ui';
import { spacing, typography, useThemedStyles } from './theme';
import { LIFESTYLE_ACHIEVEMENTS } from '../data/content/lifestyleAchievementsCatalog';
import { getDb } from '../data/db/client';
import * as achievementsRepo from '../data/db/repositories/lifestyleAchievementsRepo';
import { LIFESTYLE_PRODUCT } from '../config/lifestyleProduct';

export function LifestyleAchievementsGrid({ compact = false }: { compact?: boolean }) {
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
    locked: { opacity: 0.45 },
  }));
  const [unlocked, setUnlocked] = useState<Set<string>>(new Set());

  const load = useCallback(async () => {
    if (!LIFESTYLE_PRODUCT) return;
    const db = await getDb();
    const rows = await achievementsRepo.listUnlocks(db);
    setUnlocked(new Set(rows.map((r) => r.achievementId)));
  }, []);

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
      <View style={styles.grid}>
        {LIFESTYLE_ACHIEVEMENTS.map((a) => {
          const on = unlocked.has(a.id);
          return (
            <View key={a.id} style={[styles.cell, on && styles.cellOn, !on && styles.locked]}>
              <Text style={styles.title} numberOfLines={2}>
                {on ? '✓ ' : ''}
                {a.title}
              </Text>
            </View>
          );
        })}
      </View>
    </View>
  );
}