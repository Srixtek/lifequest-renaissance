import { useCallback, useState } from 'react';
import { Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { spacing, typography, useThemedStyles } from './theme';
import { habitsCategoryHref } from '../navigation/lifestyleTabPaths';
import { LIFESTYLE_PRODUCT } from '../config/lifestyleProduct';
import { MasterpieceFilterChip } from './masterpiece/MasterpieceFilterChip';
import { MasterpieceCard } from './masterpiece/MasterpieceCard';
import { useAppStore } from '../state/appStore';
import {
  confirmAlcoholZero,
  quickAlcoholZeroDay,
  quickStartWalk,
} from '../domain/services/lifestyleQuickActionService';
import { getDb } from '../data/db/client';
import { startChallengeSession } from '../domain/services/challengeService';

const QUICK_ACTIONS = [
  { id: 'proches_call', label: 'Appel proche' },
  { id: 'alcohol_zero', label: 'Jour sans alcool' },
  { id: 'walk', label: 'Marche' },
  { id: 'screen', label: 'Sans écran' },
  { id: 'divers', label: 'Divers' },
  { id: 'vape', label: 'Vape' },
  { id: 'sport', label: 'Sport' },
] as const;

export function LifestyleQuickActions() {
  const styles = useThemedStyles(() => ({
    row: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs, marginTop: spacing.xs },
    flash: { ...typography.caption, marginTop: spacing.xs },
  }));
  const router = useRouter();
  const refresh = useAppStore((s) => s.refresh);
  const [flash, setFlash] = useState<string | null>(null);

  const runQuick = useCallback(
    async (id: (typeof QUICK_ACTIONS)[number]['id']) => {
      setFlash(null);
      if (id === 'alcohol_zero') {
        confirmAlcoholZero(() => {
          void (async () => {
            const r = await quickAlcoholZeroDay();
            setFlash(r.message);
            await refresh();
          })();
        });
        return;
      }
      if (id === 'walk') {
        const r = await quickStartWalk();
        setFlash(r.message);
        if (r.ok) await refresh();
        return;
      }
      if (id === 'screen') {
        const db = await getDb();
        const r = await startChallengeSession(db, 'no_screen', 30 * 60);
        setFlash(r.ok ? 'Session sans écran démarrée.' : 'Un chrono sans écran tourne déjà.');
        if (r.ok) await refresh();
        return;
      }
      if (id === 'proches_call') {
        router.push(`${habitsCategoryHref('proches')}&action=call` as never);
        return;
      }
      if (id === 'divers') {
        router.push(`${habitsCategoryHref('divers')}&action=pick` as never);
        return;
      }
      if (id === 'vape') {
        router.push(habitsCategoryHref('vape') as never);
        return;
      }
      if (id === 'sport') {
        router.push(`${habitsCategoryHref('sport')}&action=session&activityId=walking` as never);
      }
    },
    [refresh, router],
  );

  const chips = (
    <View style={styles.row} testID="lifestyle-quick-actions">
      {QUICK_ACTIONS.map((a) => (
        <MasterpieceFilterChip
          key={a.id}
          testID={`lifestyle-quick-action-${a.id}`}
          label={a.label}
          onPress={() => void runQuick(a.id)}
        />
      ))}
      {flash ? <Text style={styles.flash}>{flash}</Text> : null}
    </View>
  );

  if (LIFESTYLE_PRODUCT) {
    return <MasterpieceCard style={{ marginBottom: spacing.sm }}>{chips}</MasterpieceCard>;
  }

  return chips;
}