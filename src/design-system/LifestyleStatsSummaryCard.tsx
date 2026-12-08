import { useCallback, useEffect, useState } from 'react';
import { Text, View } from 'react-native';
import { Body } from './ui';
import { spacing, typography, useThemedStyles } from './theme';
import { getDb } from '../data/db/client';
import { useAppStore } from '../state/appStore';
import { getBilanPeriodOverviewKpis } from '../domain/services/bilanAdvancedService';

export function LifestyleStatsSummaryCard() {
  const styles = useThemedStyles((colors) => ({
    row: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginTop: spacing.xs },
    tile: {
      minWidth: '46%',
      flexGrow: 1,
      padding: spacing.sm,
      borderRadius: 10,
      borderWidth: 1,
      borderColor: colors.line,
    },
    val: { ...typography.subtitle, color: colors.ink, fontWeight: '700' },
    label: { ...typography.caption, color: colors.muted, marginTop: 2 },
  }));
  const today = useAppStore((s) => s.today);
  const [lines, setLines] = useState<Array<{ label: string; value: string }>>([]);

  const load = useCallback(async () => {
    const db = await getDb();
    const anchor = today ?? new Date().toISOString().slice(0, 10);
    const kpis = await getBilanPeriodOverviewKpis(db, '7d', anchor);
    setLines(
      kpis.slice(0, 4).map((k) => ({
        label: k.metricLabel || k.label,
        value: k.value,
      })),
    );
  }, [today]);

  useEffect(() => {
    void load();
  }, [load]);

  if (lines.length === 0) {
    return <Body muted>Résumé statistique sur 7 jours — données en cours de chargement.</Body>;
  }

  return (
    <View style={styles.row}>
      {lines.map((l) => (
        <View key={l.label} style={styles.tile}>
          <Text style={styles.val}>{l.value}</Text>
          <Text style={styles.label}>{l.label}</Text>
        </View>
      ))}
    </View>
  );
}