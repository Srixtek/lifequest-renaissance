import { useCallback, useMemo, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { Body, TabScrollView } from '@/src/design-system/ui';
import { spacing, typography, useThemedStyles } from '@/src/design-system/theme';
import { TabLifestyleTitleBar } from '@/src/design-system/ux/TabWalletTitleBar';
import { getDb } from '@/src/data/db/client';
import * as lifestylePointsRepo from '@/src/data/db/repositories/lifestylePointsRepo';
import { ledgerPeriodBreakdown } from '@/src/domain/services/bilanPeriodService';
import { useAppStore } from '@/src/state/appStore';
import { rangeDates } from '@/src/domain/rules/dates';
import { MasterpieceFilterChip } from '@/src/design-system/masterpiece/MasterpieceFilterChip';
import { MasterpieceMetricTile } from '@/src/design-system/masterpiece/MasterpieceMetricTile';
import { MasterpiecePointsSparkline } from '@/src/design-system/masterpiece/MasterpiecePointsSparkline';
import { MasterpieceSectionHeader } from '@/src/design-system/masterpiece/MasterpieceSectionHeader';
import { PeriodCoverageBanner } from '@/src/design-system/bilan/BilanStatsUi';
import { Sparkles } from 'lucide-react-native';

type PointsPeriod = '7d' | '30d' | '365d' | 'all';

function periodBounds(today: string, period: PointsPeriod): { from: string; to: string; label: string } {
  if (period === 'all') return { from: '1970-01-01', to: today, label: 'Depuis le début' };
  const days = period === '7d' ? 7 : period === '30d' ? 30 : 365;
  const range = rangeDates(today, days);
  return { from: range[0]!, to: range[range.length - 1]!, label: `${range[0]} → ${range[range.length - 1]}` };
}

function originKind(row: lifestylePointsRepo.LifestylePointsLedgerRow): 'achievement' | 'correction' | 'activity' {
  if (row.amount < 0 || row.compensationRef) return 'correction';
  if ((row.evidenceKey ?? '').startsWith('lifestyle-achievement:')) return 'achievement';
  return 'activity';
}

const CATEGORY_FILTERS = [
  { id: 'all', label: 'Toutes' },
  { id: 'sport', label: 'Sport' },
  { id: 'vape', label: 'Vape' },
  { id: 'alcool', label: 'Alcool' },
  { id: 'proches', label: 'Proches' },
  { id: 'sans_ecran', label: 'Sans écran' },
  { id: 'divers', label: 'Divers' },
  { id: 'autre', label: 'Autre' },
] as const;

export default function LifestylePointsHistoryScreen() {
  const router = useRouter();
  const today = useAppStore((s) => s.today);
  const totalStore = useAppStore((s) => s.lifestylePointsTotal);
  const refresh = useAppStore((s) => s.refreshEconomy);
  const [rows, setRows] = useState<lifestylePointsRepo.LifestylePointsLedgerRow[]>([]);
  const [period, setPeriod] = useState<PointsPeriod>('30d');
  const [category, setCategory] = useState<string>('all');
  const [breakdown, setBreakdown] = useState({ net: 0, fromActivities: 0, fromAchievements: 0, corrections: 0 });
  const [periodLabel, setPeriodLabel] = useState('');

  const styles = useThemedStyles((c) => ({
    statRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginBottom: spacing.md },
    filterRow: { flexDirection: 'row', flexWrap: 'wrap', marginBottom: spacing.sm },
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
    kind: { ...typography.caption, color: c.ember, fontWeight: '700' },
  }));

  const bounds = useMemo(() => periodBounds(today ?? '2026-01-01', period), [today, period]);

  const load = useCallback(async () => {
    const db = await getDb();
    const b = periodBounds(today ?? '2026-01-01', period);
    const ledger = await ledgerPeriodBreakdown(db, b.from, b.to);
    const list = await lifestylePointsRepo.listRecentFiltered(db, {
      limit: 150,
      category: category === 'all' ? null : category,
      localFrom: b.from === '1970-01-01' ? undefined : b.from,
      localTo: b.to,
    });
    setBreakdown(ledger);
    setPeriodLabel(b.label);
    setRows(list);
    await refresh();
  }, [category, period, refresh, today]);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  const sparkValues = useMemo(() => {
    const chronological = [...rows].reverse();
    let run = totalStore - rows.reduce((s, x) => s + x.amount, 0);
    return chronological.map((r) => {
      run += r.amount;
      return run;
    });
  }, [rows, totalStore]);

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
      <MasterpieceSectionHeader title="Étoiles & points" subtitle="Registre officiel — ledger SQLite" icon={Sparkles} />
      <View style={styles.statRow}>
        <MasterpieceMetricTile label="Solde" value={`★ ${totalStore}`} accent />
        <MasterpieceMetricTile label="Période (net)" value={`${breakdown.net >= 0 ? '+' : ''}${breakdown.net}`} />
        <MasterpieceMetricTile label="Actions" value={`+${breakdown.fromActivities}`} />
        <MasterpieceMetricTile label="Succès" value={`+${breakdown.fromAchievements}`} />
      </View>
      {breakdown.corrections < 0 ? (
        <Body muted>Corrections sur la période : {breakdown.corrections}</Body>
      ) : null}
      <View style={styles.filterRow}>
        {(['7d', '30d', '365d', 'all'] as PointsPeriod[]).map((p) => (
          <MasterpieceFilterChip
            key={p}
            label={p === 'all' ? 'Tout' : p}
            selected={period === p}
            onPress={() => setPeriod(p)}
            testID={`points-period-${p}`}
          />
        ))}
      </View>
      <PeriodCoverageBanner label={periodLabel} />
      <View style={styles.filterRow}>
        {CATEGORY_FILTERS.map((c) => (
          <MasterpieceFilterChip
            key={c.id}
            label={c.label}
            selected={category === c.id}
            onPress={() => setCategory(c.id)}
          />
        ))}
      </View>
      <MasterpiecePointsSparkline values={sparkValues} />
      <Body muted>Historique (plus récent en premier). Montants négatifs = corrections.</Body>
      {rows.length === 0 ? <Body muted>Aucune écriture sur ce filtre.</Body> : null}
      {rows.map((r) => {
        const kind = originKind(r);
        const kindLabel =
          kind === 'achievement' ? 'Succès' : kind === 'correction' ? 'Correction' : 'Activité';
        return (
          <View key={r.id} style={styles.line} accessibilityLabel={`${r.origin}, ${r.amount}`}>
            <View style={{ flex: 1 }}>
              <Text style={styles.kind}>{kindLabel}</Text>
              <Text style={styles.meta}>{r.origin}</Text>
              <Text style={styles.meta}>
                {r.category} · {r.occurredAt.slice(0, 10)}
              </Text>
            </View>
            <Text style={r.amount >= 0 ? styles.amtPos : styles.amtNeg}>
              {r.amount >= 0 ? '+' : ''}
              {r.amount}
            </Text>
          </View>
        );
      })}
    </TabScrollView>
  );
}