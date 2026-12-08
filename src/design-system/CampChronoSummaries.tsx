import { useCallback, useEffect, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { spacing, typography, useThemedStyles } from './theme';
import { getDb } from '../data/db/client';
import { useAppStore } from '../state/appStore';
import { formatDuration as formatVapeDuration, safeElapsedSec } from '../domain/rules/vapeMain';
import { formatDuration as formatAlcoholDuration } from '../domain/rules/alcoholMain';
import { getVapeTrackerDashboard } from '../domain/services/vapeTrackerService';
import { getPornTrackerDashboard } from '../domain/services/pornTrackerService';
import { getAlcoholAbstinenceDashboard } from '../domain/services/alcoholAbstinenceService';
import type { HabitCategoryId } from '../domain/models/types';
import { SecondaryLink } from './ui';
import * as challengeSessionRepo from '../data/db/repositories/challengeSessionRepo';
import { CHALLENGE_TYPE_LABELS } from '../domain/models/challengeSession';

type ChronoRow = {
  id: string;
  label: string;
  category: HabitCategoryId;
  startedAt: string | null;
  format: 'vape' | 'alcohol';
  tickLabel: string;
};

function formatRow(row: ChronoRow, nowMs: number): string {
  if (row.id === 'screen') return row.tickLabel;
  if (!row.startedAt) return 'Chrono prêt';
  const e = safeElapsedSec(row.startedAt, nowMs);
  if (e.anomaly) return 'Horloge incohérente';
  if (e.sec <= 0) return '0:00';
  return row.format === 'alcohol' ? formatAlcoholDuration(e.sec) : formatVapeDuration(e.sec);
}

export function CampChronoSummaries() {
  const styles = useThemedStyles((colors) => ({
    block: { marginTop: spacing.md, marginBottom: spacing.xs },
    title: { ...typography.subtitle, color: colors.ink, marginBottom: spacing.xs, fontSize: 16 },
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
      minHeight: 44,
    },
    kicker: { ...typography.caption, color: colors.muted, fontSize: 10 },
    value: { ...typography.subtitle, color: colors.gold, fontWeight: '700', marginTop: 2, fontSize: 14 },
    link: { marginTop: spacing.sm },
  }));

  const router = useRouter();
  const goals = useAppStore((s) => s.goals);
  const [baseRows, setBaseRows] = useState<Omit<ChronoRow, 'tickLabel'>[]>([]);
  const [display, setDisplay] = useState<ChronoRow[]>([]);
  const [tickLive, setTickLive] = useState(false);

  const load = useCallback(async () => {
    const active = goals.filter((g) => g.status === 'active');
    const next: Omit<ChronoRow, 'tickLabel'>[] = [];
    const db = await getDb();

    const vapeAbst = active.some((g) => g.templateId === 'vape_sessions' && g.kind === 'abstinence');
    if (vapeAbst) {
      const dash = await getVapeTrackerDashboard(db);
      next.push({
        id: 'vape',
        label: 'Vape abstinence',
        category: 'vape',
        startedAt: dash.active?.startedAt ?? null,
        format: 'vape',
      });
    }

    const pornAbst = active.some((g) => g.templateId === 'porn_abstinence' && g.kind === 'abstinence');
    if (pornAbst) {
      const dash = await getPornTrackerDashboard(db);
      next.push({
        id: 'porn',
        label: 'Sans pornographie',
        category: 'personnel',
        startedAt: dash.active?.startedAt ?? null,
        format: 'vape',
      });
    }

    const alcoholGoal = active.some((g) => g.templateId === 'alcohol_limit');
    if (alcoholGoal) {
      const dash = await getAlcoholAbstinenceDashboard(db);
      next.push({
        id: 'alcohol',
        label: 'Abstinence alcool',
        category: 'alcool',
        startedAt: dash.active?.startedAt ?? null,
        format: 'alcohol',
      });
    }

    const screenFree = active.some((g) => g.templateId === 'screen_free');
    if (screenFree) {
      next.push({
        id: 'screen',
        label: 'Sans écran',
        category: 'sans_ecran',
        startedAt: null,
        format: 'vape',
      });
    }

    const running = await challengeSessionRepo.listAllRunning(db);
    for (const cs of running) {
      const label = CHALLENGE_TYPE_LABELS[cs.type] ?? cs.type;
      const cat: HabitCategoryId =
        cs.type === 'sport'
          ? 'sport'
          : cs.type === 'no_screen'
            ? 'sans_ecran'
            : cs.type === 'no_porn'
              ? 'personnel'
              : 'vape';
      if (next.some((r) => r.id === `cs:${cs.id}`)) continue;
      next.push({
        id: `cs:${cs.id}`,
        label,
        category: cat,
        startedAt: cs.startedUtc,
        format: cs.type === 'no_vape' || cs.type === 'no_porn' ? 'vape' : 'alcohol',
      });
    }

    setBaseRows(next);
  }, [goals]);

  useFocusEffect(
    useCallback(() => {
      setTickLive(true);
      void load();
      return () => setTickLive(false);
    }, [load]),
  );

  useEffect(() => {
    const staticRows = baseRows.map((r) => ({
      ...r,
      tickLabel: r.id === 'screen' ? 'Chrono disponible' : formatRow({ ...r, tickLabel: '' }, Date.now()),
    }));
    if (!tickLive) {
      setDisplay(staticRows);
      return undefined;
    }
    const liveRows = baseRows.filter((r) => r.id !== 'screen' && r.startedAt);
    if (liveRows.length === 0) {
      setDisplay(staticRows);
      return undefined;
    }
    const tick = () => {
      const now = Date.now();
      setDisplay(
        baseRows.map((r) => ({
          ...r,
          tickLabel:
            r.id === 'screen'
              ? 'Chrono disponible'
              : formatRow({ ...r, tickLabel: '' }, now),
        })),
      );
    };
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [baseRows, tickLive]);

  if (display.length === 0) return null;

  const openCategory = (category: HabitCategoryId) => {
    router.push({
      pathname: '/(tabs)/goals',
      params: { habitCategory: category },
    });
  };

  return (
    <View style={styles.block}>
      <Text style={styles.title}>Chronos abstinence</Text>
      <View style={styles.row}>
        {display.map((r) => (
          <Pressable
            key={r.id}
            style={({ pressed }) => [styles.card, pressed && { opacity: 0.9 }]}
            accessibilityRole="button"
            onPress={() => openCategory(r.category)}
          >
            <Text style={styles.kicker}>{r.label}</Text>
            <Text style={styles.value}>{r.tickLabel}</Text>
          </Pressable>
        ))}
      </View>
      <View style={styles.link}>
        <SecondaryLink label="Quêtes — chronos complets" onPress={() => router.push('/(tabs)/goals')} />
      </View>
    </View>
  );
}