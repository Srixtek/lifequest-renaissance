import { useCallback, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { Body, TabScrollView } from '@/src/design-system/ui';
import { spacing, typography, useThemedStyles } from '@/src/design-system/theme';
import { TabLifestyleTitleBar } from '@/src/design-system/ux/TabWalletTitleBar';
import { getDb } from '@/src/data/db/client';
import * as lifestylePointsRepo from '@/src/data/db/repositories/lifestylePointsRepo';
import { useAppStore } from '@/src/state/appStore';
import { localDateWithDayStart } from '@/src/domain/rules/dates';
import { MasterpieceMetricTile } from '@/src/design-system/masterpiece/MasterpieceMetricTile';
import { MasterpiecePointsSparkline } from '@/src/design-system/masterpiece/MasterpiecePointsSparkline';
import { MasterpieceSectionHeader } from '@/src/design-system/masterpiece/MasterpieceSectionHeader';
import { Sparkles } from 'lucide-react-native';

function dayBounds(profileHour: number, tz: string | undefined) {
  const today = localDateWithDayStart(new Date(), profileHour, tz);
  const start = `${today}T00:00:00.000Z`;
  const week = new Date();
  week.setUTCDate(week.getUTCDate() - 7);
  const weekStart = week.toISOString();
  return { today, start, weekStart };
}

export default function LifestylePointsHistoryScreen() {
  const router = useRouter();
  const profile = useAppStore((s) => s.profile);
  const totalStore = useAppStore((s) => s.lifestylePointsTotal);
  const refresh = useAppStore((s) => s.refreshEconomy);
  const [rows, setRows] = useState<lifestylePointsRepo.LifestylePointsLedgerRow[]>([]);
  const [todayPts, setTodayPts] = useState(0);
  const [weekPts, setWeekPts] = useState(0);

  const styles = useThemedStyles((c) => ({
    statRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginBottom: spacing.md },
    stat: {
      flex: 1,
      minWidth: 100,
      borderRadius: 10,
      borderWidth: 1,
      borderColor: c.line,
      padding: spacing.sm,
    },
    statLabel: { ...typography.caption, color: c.muted },
    statVal: { ...typography.subtitle, color: c.goldBright, fontWeight: '800', marginTop: 4 },
    line: {
      borderBottomWidth: 1,
      borderBottomColor: c.line,
      paddingVertical: spacing.sm,
      flexDirection: 'row',
      justifyContent: 'space-between',
      gap: spacing.sm,
    },
    amtPos: { ...typography.body, color: c.success, fontWeight: '700' },
    amtNeg: { ...typography.body, color: c.warn, fontWeight: '700' },
    meta: { ...typography.caption, color: c.muted, flex: 1 },
  }));

  const load = useCallback(async () => {
    const db = await getDb();
    const { start, weekStart } = dayBounds(profile?.dayStartHour ?? 4, profile?.timezone);
    const allToday = await lifestylePointsRepo.sumPointsSince(db, start);
    const allWeek = await lifestylePointsRepo.sumPointsSince(db, weekStart);
    const list = await lifestylePointsRepo.listRecent(db, 120);
    setTodayPts(allToday);
    setWeekPts(allWeek);
    setRows(list);
    await refresh();
  }, [profile?.dayStartHour, profile?.timezone, refresh]);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  return (
    <TabScrollView
      header={
        <TabLifestyleTitleBar
          title="Points motivation"
          leading={
            <Pressable onPress={() => router.back()} accessibilityRole="button" hitSlop={8}>
              <Text style={{ fontSize: 18 }}>←</Text>
            </Pressable>
          }
        />
      }
    >
      <MasterpieceSectionHeader title="Étoiles & points" subtitle="Progression motivation" icon={Sparkles} />
      <View style={styles.statRow}>
        <MasterpieceMetricTile label="Total" value={`★ ${totalStore}`} accent />
        <MasterpieceMetricTile label="Aujourd&apos;hui" value={`+${todayPts}`} />
        <MasterpieceMetricTile label="7 jours" value={`+${weekPts}`} />
      </View>
      <MasterpiecePointsSparkline
        values={[...rows].reverse().slice(-24).reduce<number[]>((acc, r) => {
          const prev = acc.length ? acc[acc.length - 1] : totalStore - rows.reduce((s, x) => s + x.amount, 0);
          acc.push(prev + r.amount);
          return acc;
        }, [])}
      />
      <Body muted>Historique (plus récent en premier) — les corrections apparaissent en négatif.</Body>
      {rows.length === 0 ? <Body muted>Aucun point pour l&apos;instant.</Body> : null}
      {rows.map((r) => (
        <View key={r.id} style={styles.line}>
          <View style={{ flex: 1 }}>
            <Text style={styles.meta}>{r.origin}</Text>
            <Text style={styles.meta}>{r.category}</Text>
          </View>
          <Text style={r.amount >= 0 ? styles.amtPos : styles.amtNeg}>
            {r.amount >= 0 ? '+' : ''}
            {r.amount}
          </Text>
        </View>
      ))}
    </TabScrollView>
  );
}