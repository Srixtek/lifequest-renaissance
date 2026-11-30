import { useCallback, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { spacing, typography, useThemedStyles } from './theme';
import { getDb } from '../data/db/client';
import { useAppStore } from '../state/appStore';
import { formatDuration as formatVapeDuration } from '../domain/rules/vapeMain';
import { formatDuration as formatAlcoholDuration } from '../domain/rules/alcoholMain';
import { getVapeTrackerDashboard } from '../domain/services/vapeTrackerService';
import { getPornTrackerDashboard } from '../domain/services/pornTrackerService';
import { getAlcoholAbstinenceDashboard } from '../domain/services/alcoholAbstinenceService';
import { SecondaryLink } from './ui';

type Summary = { id: string; label: string; line: string; route: string };

export function CampChronoSummaries() {
  const styles = useThemedStyles((colors) => ({
    block: { marginTop: spacing.md, marginBottom: spacing.xs },
    title: { ...typography.subtitle, color: colors.ink, marginBottom: spacing.xs },
    row: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: spacing.sm,
    },
    card: {
      flex: 1,
      minWidth: '46%',
      borderRadius: 12,
      borderWidth: 1,
      borderColor: colors.lineBright,
      backgroundColor: colors.card,
      padding: spacing.sm,
      minHeight: 48,
    },
    kicker: { ...typography.caption, color: colors.muted, fontSize: 10 },
    value: { ...typography.subtitle, color: colors.gold, fontWeight: '700', marginTop: 2 },
    link: { marginTop: spacing.sm },
  }));

  const router = useRouter();
  const goals = useAppStore((s) => s.goals);
  const [rows, setRows] = useState<Summary[]>([]);

  const load = useCallback(async () => {
    const active = goals.filter((g) => g.status === 'active');
    const next: Summary[] = [];
    const db = await getDb();

    const vapeAbst = active.some((g) => g.templateId === 'vape_sessions' && g.kind === 'abstinence');
    if (vapeAbst) {
      const dash = await getVapeTrackerDashboard(db);
      const sec = dash.active?.elapsedSec ?? 0;
      next.push({
        id: 'vape',
        label: 'Vape abstinence',
        line: sec > 0 ? formatVapeDuration(sec) : 'Chrono prêt',
        route: '/(tabs)/goals',
      });
    }

    const pornAbst = active.some((g) => g.templateId === 'porn_abstinence' && g.kind === 'abstinence');
    if (pornAbst) {
      const dash = await getPornTrackerDashboard(db);
      const sec = dash.active?.elapsedSec ?? 0;
      next.push({
        id: 'porn',
        label: 'Sans pornographie',
        line: sec > 0 ? formatVapeDuration(sec) : 'Chrono prêt',
        route: '/(tabs)/goals',
      });
    }

    const alcoholGoal = active.some((g) => g.templateId === 'alcohol_limit');
    if (alcoholGoal) {
      const dash = await getAlcoholAbstinenceDashboard(db);
      const sec = dash.active?.elapsedSec ?? 0;
      next.push({
        id: 'alcohol',
        label: 'Abstinence alcool',
        line: sec > 0 ? formatAlcoholDuration(sec) : 'Chrono prêt',
        route: '/(tabs)/goals',
      });
    }

    setRows(next);
  }, [goals]);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  if (rows.length === 0) return null;

  return (
    <View style={styles.block}>
      <Text style={styles.title}>Chronos abstinence (résumé)</Text>
      <View style={styles.row}>
        {rows.map((r) => (
          <Pressable
            key={r.id}
            style={({ pressed }) => [styles.card, pressed && { opacity: 0.9 }]}
            accessibilityRole="button"
            onPress={() => router.push(r.route)}
          >
            <Text style={styles.kicker}>{r.label}</Text>
            <Text style={styles.value}>{r.line}</Text>
          </Pressable>
        ))}
      </View>
      <View style={styles.link}>
        <SecondaryLink label="Ouvrir les chronos complets dans Quêtes" onPress={() => router.push('/(tabs)/goals')} />
      </View>
    </View>
  );
}