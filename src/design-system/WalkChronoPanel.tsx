import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, Text, TextInput, View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { Body, Button } from './ui';
import { spacing, typography, useColors, useThemedStyles } from './theme';
import { FantasyPanel } from './FantasyPanel';
import { RewardFeedback } from './RewardFeedback';
import { notifyRealActionReward } from '../domain/services/rewardNotificationBridge';
import { getDb } from '../data/db/client';
import type { ChallengeSession } from '../domain/models/challengeSession';
import {
  closeChallengeSession,
  completeSportChallenge,
  displayElapsedSec,
  getActiveChallenge,
  startChallengeSession,
} from '../domain/services/challengeService';
import { formatChallengeHms } from '../domain/rules/challengeDuration';
import type { SportMetric } from '../domain/rules/sport';
import { friendlyDbError } from '../utils/dbErrors';

function parseKm(text: string): number | null {
  const t = text.trim().replace(',', '.');
  if (!t) return null;
  const km = Number(t);
  if (!Number.isFinite(km) || km <= 0) return null;
  return Math.round(km * 1000);
}

export function WalkChronoPanel({
  goal,
}: {
  goal: { metric: SportMetric; target: number } | null;
  onMessage?: (msg: string | null) => void;
}) {
  const themeColors = useColors();
  const styles = useThemedStyles((colors) => ({
    title: { ...typography.subtitle, color: colors.gold, marginBottom: spacing.xs },
    timerBox: { marginTop: spacing.sm, gap: spacing.sm },
    timer: { ...typography.timer, color: colors.ink, textAlign: 'center' },
    row: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
    small: { ...typography.caption, color: colors.muted, marginTop: 4 },
    input: {
      borderWidth: 1,
      borderColor: colors.line,
      borderRadius: 8,
      padding: spacing.sm,
      color: colors.ink,
      backgroundColor: colors.card,
      marginTop: spacing.xs,
    },
    err: { ...typography.caption, color: colors.ember, marginTop: spacing.xs },
  }));

  const [running, setRunning] = useState<ChallengeSession | null>(null);
  const [tick, setTick] = useState(0);
  const [busy, setBusy] = useState(false);
  const [finishOpen, setFinishOpen] = useState(false);
  const [kmText, setKmText] = useState('');
  const [feedback, setFeedback] = useState<{
    actionLabel: string;
    realAction?: import('../domain/services/realActionRewardPolicy').RealActionFeedback | null;
    detail?: string;
    info?: string;
  } | null>(null);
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

  const run = async (fn: () => Promise<void>) => {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    try {
      await fn();
    } catch (err) {
      setFeedback({ actionLabel: 'Erreur', info: friendlyDbError(err) });
    } finally {
      lock.current = false;
      setBusy(false);
      await reload();
    }
  };

  const start = () =>
    run(async () => {
      const db = await getDb();
      const goalSec = goal?.metric === 'duration_sec' && goal.target > 0 ? goal.target : null;
      const r = await startChallengeSession(db, 'sport', goalSec, { sportActivityId: 'walking' });
      if (!r.ok) {
        setFeedback({
          actionLabel: 'Chrono Sport',
          info: 'Un chrono Sport est déjà en cours. Termine-le avant d\'en relancer un.',
        });
        return;
      }
      setFeedback(null);
      setFinishOpen(false);
      setKmText('');
    });

  const finish = (distanceM: number | null) =>
    run(async () => {
      if (!running || elapsed <= 0) return;
      const db = await getDb();
      const r = await completeSportChallenge(db, running.id, 0, {
        confirmedDurationSec: elapsed,
        walkDistanceM: distanceM,
      });
      if (!r.ok) {
        setFeedback({ actionLabel: 'Marche', info: 'Impossible de terminer le chrono.' });
        return;
      }
      const dup = r.journal && 'duplicate' in r.journal && r.journal.duplicate;
      const ra = r.journal && r.journal.ok ? r.journal.realAction : null;
      const dur = formatChallengeHms(elapsed);
      setFeedback({
        actionLabel: 'Marche enregistrée',
        realAction: dup ? null : ra,
        detail: dup ? 'Déjà enregistrée.' : `Durée : ${dur}${distanceM != null ? ` · ${(distanceM / 1000).toFixed(2)} km` : ''}`,
      });
      if (!dup) {
        notifyRealActionReward({ icon: '🚶', actionLabel: 'Marche enregistrée', realAction: ra });
      }
      setFinishOpen(false);
      setKmText('');
    });

  const cancel = () =>
    run(async () => {
      if (!running) return;
      const db = await getDb();
      const r = await closeChallengeSession(db, running.id, 'interrupted', { requireSportConfirm: false });
      setFeedback({
        actionLabel: 'Chrono annulé',
        info: r.ok ? 'Aucune séance enregistrée.' : 'Annulation impossible.',
      });
      setFinishOpen(false);
    });

  return (
    <FantasyPanel>
      <Text style={styles.title}>Chrono Marche</Text>
      <Body muted>Démarre quand tu veux — la durée réelle (à la seconde) est enregistrée à la fin. Distance en km facultative.</Body>
      {goal?.metric === 'duration_sec' && goal.target > 0 ? (
        <Text style={styles.small}>Indicateur quête : environ {Math.round(goal.target / 60)} min (non obligatoire).</Text>
      ) : null}
      {!running ? (
        <Button label="Démarrer" onPress={() => void start()} disabled={busy} />
      ) : finishOpen ? (
        <View style={styles.timerBox}>
          <Text style={styles.timer}>{formatChallengeHms(elapsed)}</Text>
          <Body muted>Distance parcourue (optionnelle)</Body>
          <TextInput
            style={styles.input}
            placeholder="km, ex. 1.5"
            placeholderTextColor={themeColors.muted}
            keyboardType="decimal-pad"
            value={kmText}
            onChangeText={setKmText}
            editable={!busy}
          />
          <View style={styles.row}>
            <Button
              label="Valider"
              onPress={() => {
                const trimmed = kmText.trim();
                if (trimmed !== '') {
                  const d = parseKm(kmText);
                  if (d === null) {
                    setFeedback({ actionLabel: 'Distance invalide', info: 'Saisis un nombre de km positif (ex. 1,5).' });
                    return;
                  }
                  void finish(d);
                } else void finish(null);
              }}
              disabled={busy || elapsed <= 0}
            />
            <Button
              label="Sans distance"
              variant="secondary"
              onPress={() => void finish(null)}
              disabled={busy || elapsed <= 0}
            />
            <Button label="Retour" variant="ghost" onPress={() => setFinishOpen(false)} disabled={busy} />
          </View>
        </View>
      ) : (
        <View style={styles.timerBox}>
          <Text style={styles.timer}>{formatChallengeHms(elapsed)}</Text>
          <View style={styles.row}>
            <Button label="Terminer" onPress={() => setFinishOpen(true)} disabled={busy} />
            <Button label="Annuler" variant="ghost" onPress={() => void cancel()} disabled={busy} />
          </View>
        </View>
      )}
      {feedback ? (
        <RewardFeedback
          actionLabel={feedback.actionLabel}
          realAction={feedback.realAction}
          detail={feedback.detail}
          info={feedback.info}
        />
      ) : null}
    </FantasyPanel>
  );
}