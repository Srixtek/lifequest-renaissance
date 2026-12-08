import { useCallback, useEffect, useState } from 'react';
import { Text, View } from 'react-native';
import { Body } from './ui';
import { spacing, typography, useThemedStyles } from './theme';
import { getDb } from '../data/db/client';
import { useAppStore } from '../state/appStore';
import * as lifestylePointsRepo from '../data/db/repositories/lifestylePointsRepo';
import { localDateWithDayStart } from '../domain/rules/dates';

export function LifestylePointsTodayCard() {
  const styles = useThemedStyles((colors) => ({
    row: {
      flexDirection: 'row',
      alignItems: 'baseline',
      gap: spacing.sm,
      marginTop: spacing.xs,
    },
    val: { ...typography.title, color: colors.gold, fontWeight: '800' },
  }));
  const profile = useAppStore((s) => s.profile);
  const today = useAppStore((s) => s.today);
  const [todayPts, setTodayPts] = useState(0);
  const [total, setTotal] = useState(0);

  const load = useCallback(async () => {
    const db = await getDb();
    const d = today ?? localDateWithDayStart(new Date(), profile?.dayStartHour ?? 4, profile?.timezone ?? 'UTC');
    const start = `${d}T${String(profile?.dayStartHour ?? 4).padStart(2, '0')}:00:00.000Z`;
    setTodayPts(await lifestylePointsRepo.sumPointsSince(db, start));
    setTotal(await lifestylePointsRepo.getTotalPoints(db));
  }, [profile?.dayStartHour, profile?.timezone, today]);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <View>
      <View style={styles.row}>
        <Text style={styles.val}>+{todayPts}</Text>
        <Body muted>points aujourd&apos;hui</Body>
      </View>
      <Body muted>Total {total} points</Body>
    </View>
  );
}