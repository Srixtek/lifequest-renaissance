import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { Body, Button, Chip } from './ui';
import { spacing, typography, useThemedStyles } from './theme';
import { FantasyPanel } from './FantasyPanel';
import { ProgressBar } from './ProgressBar';
import { getDb } from '../data/db/client';
import type { ChallengeSession } from '../domain/models/challengeSession';
import {
  closeChallengeSession,
  completeSportChallenge,
  displayElapsedSec,
  getActiveChallenge,
  startChallengeSession,
} from '../domain/services/challengeService';
import { formatRealActionToast } from '../domain/services/realActionRewardPolicy';
import { formatChallengeHms, progressTowardTarget } from '../domain/rules/challengeDuration';
import type { SportMetric } from '../domain/rules/sport';
import { friendlyDbError } from '../utils/dbErrors';

const WALK_TARGETS_MIN = [10, 15, 20] as const;

export function WalkChronoPanel({
  goal,
  onMessage,
}: {
  goal: { metric: SportMetric; target: number } | null;
  onMessage: (msg: string | null) => void;
}) {
  const styles = useThemedStyles((colors) => ({
  title: { ...typography.subtitle, color: colors.gold, marginBottom: spacing.xs },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs, marginTop: spacing.sm },
  small: { ...typography.caption, color: colors.muted, marginTop: 4 },
  timerBox: { marginTop: spacing.sm, gap: spacing.sm },
  timer: { ...typography.timer, color: colors.ink, textAlign: 'center' },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
}));

  const [running, setRunning] = useState<ChallengeSession | null>(null);
  const [tick, setTick] = useState(0);
  const [busy, setBusy] = useState(false);
  const [targetMin, setTargetMin] = useState(10);
  const lock = useRef(false);

  const reload = useCallback(async () => {
    const db = await getDb();
    const s = await getActiveChallenge(db, 'sport');
    if (s?.sportActivityId === 'walking') setRunning(s);
    else setRunning(null);
  }, []);

  useFocusEffect(useCallback(() => { void reload(); }, [reload]));
  useEffect(() => {
    const sub = AppState.addEventListener('change', (st) => { if (st === 'active') void reload(); });
    return () => sub.remove();
  }, [reload]);

  useEffect(() => {
    if (!running) return;
    const id = setInterval(() => setTick((n) => n + 1), 1000);
    return () => clearInterval(id);
  }, [running]);

  void tick;
  const elapsed = running ? displayElapsedSec(running) : 0;
  const goalSec = goal?.metric === 'duration_sec' && goal.target > 0 ? goal.target : null;
  const targetSec = running?.targetDurationSec ?? goalSec ?? targetMin * 60;
  const progress = progressTowardTarget(elapsed, targetSec);

  const run = async (fn: () => Promise<void>) => {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    try {
      await fn();
    } catch (err) {
      onMessage(friendlyDbError(err));
    } finally {
      lock.current = false;
      setBusy(false);
      await reload();
    }
  };

  const start = () =>
    run(async () => {
      const db = await getDb();
      const r = await startChallengeSession(db, 'sport', targetSec, { sportActivityId: 'walking' });
      if (!r.ok) {
        onMessage('Un chrono Sport est déjà en cours (Marche ou autre). Termine-le avant d\'en relancer un.');
        return;
      }
      onMessage('Chrono Marche démarré — tu peux fermer l\'app.');
    });

  const finish = () =>
    run(async () => {
      if (!running) return;
      const db = await getDb();
      const minutes = Math.max(1, Math.round(elapsed / 60));
      const r = await completeSportChallenge(db, running.id, minutes);
      if (!r.ok) {
        onMessage('Impossible de terminer le chrono.');
        return;
      }
      const reward =
        r.journal && r.journal.ok && !r.journal.duplicate
          ? formatRealActionToast('Marche enregistrée', r.journal.realAction)
          : null;
      onMessage(reward ?? `Marche enregistrée (${minutes} min).`);
    });

  const cancel = () =>
    run(async () => {
      if (!running) return;
      const db = await getDb();
      const r = await closeChallengeSession(db, running.id, 'interrupted', { requireSportConfirm: false });
      onMessage(r.ok ? 'Chrono annulé — aucune récompense.' : 'Annulation impossible.');
    });

  return (
    <FantasyPanel>
      <Text style={styles.title}>Chrono Marche</Text>
      <Body muted>
        Démarre, puis termine pour enregistrer une séance (récompense selon la politique en vigueur). L&apos;objectif du
        jour s&apos;affiche si tu en as un.
      </Body>
      {!running ? (
        <>
          <View style={styles.chips}>
            {WALK_TARGETS_MIN.map((m) => (
              <Chip key={m} label={`${m} min`} selected={targetMin === m} onPress={() => setTargetMin(m)} />
            ))}
          </View>
          {goalSec ? (
            <Text style={styles.small}>
              Objectif actuel : {Math.round(goalSec / 60)} min
            </Text>
          ) : null}
          <Button label="Démarrer" onPress={() => void start()} disabled={busy} />
        </>
      ) : (
        <View style={styles.timerBox}>
          <Text style={styles.timer}>{formatChallengeHms(elapsed)}</Text>
          {progress != null ? (
            <ProgressBar progress={progress} label={`Vers ${Math.round(targetSec / 60)} min`} />
          ) : null}
          <View style={styles.row}>
            <Button label="Terminer" onPress={() => void finish()} disabled={busy} />
            <Button label="Annuler" variant="ghost" onPress={() => void cancel()} disabled={busy} />
          </View>
        </View>
      )}
    </FantasyPanel>
  );
}
