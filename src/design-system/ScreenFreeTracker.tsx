import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { Body, Button, Chip, Field } from './ui';
import { spacing, typography, useThemedStyles } from './theme';
import { FantasyPanel } from './FantasyPanel';
import { ProgressBar } from './ProgressBar';
import { getDb } from '../data/db/client';
import * as challengeSessionRepo from '../data/db/repositories/challengeSessionRepo';
import {
  completeScreenChallenge,
  displayElapsedSec,
  getActiveChallenge,
  startChallengeSession,
} from '../domain/services/challengeService';
import {
  formatChallengeHms,
  parsePositiveTargetMinutes,
  progressTowardTarget,
} from '../domain/rules/challengeDuration';
import { SCREEN_TARGET_MINUTES } from '../domain/models/challengeSession';
import { friendlyDbError } from '../utils/dbErrors';
import { formatRealActionToast } from '../domain/services/realActionRewardPolicy';
import { notifyRealActionReward } from '../domain/services/rewardNotificationBridge';
import { TrackerMonthCalendarSection, screenFreeMonthVisuals } from './TrackerMonthCalendarSection';
import { alcoholLogicalDate } from '../domain/rules/alcohol';
import * as profileRepo from '../data/db/repositories/profileRepo';

export function ScreenFreeTracker() {
  const styles = useThemedStyles((colors) => ({
  title: { ...typography.subtitle, color: colors.ink, marginBottom: spacing.xs },
  msg: { ...typography.caption, color: colors.gold, marginTop: spacing.sm },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginTop: spacing.md },
  timerCard: { marginTop: spacing.md, gap: spacing.sm },
  timer: { ...typography.timer, color: colors.ink, textAlign: 'center' },
  recordLine: { ...typography.caption, color: colors.muted, textAlign: 'center' },
}));

  const [tick, setTick] = useState(0);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [running, setRunning] = useState<Awaited<ReturnType<typeof getActiveChallenge>>>(null);
  const [recordMin, setRecordMin] = useState(0);
  const [targetMin, setTargetMin] = useState(30);
  const [customMin, setCustomMin] = useState('');
  const [closePending, setClosePending] = useState(false);
  const [today, setToday] = useState(alcoholLogicalDate(new Date(), undefined, 4));
  const startLock = useRef(false);
  const closeLock = useRef(false);

  const reload = useCallback(async () => {
    const db = await getDb();
    setRunning(await getActiveChallenge(db, 'no_screen'));
    setRecordMin(await challengeSessionRepo.bestValidatedMinutes(db, 'no_screen'));
    const profile = await profileRepo.getProfile(db);
    setToday(alcoholLogicalDate(new Date(), profile?.timezone, profile?.dayStartHour ?? 4));
  }, []);

  useFocusEffect(
    useCallback(() => {
      void reload();
    }, [reload]),
  );

  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active') void reload();
    });
    return () => sub.remove();
  }, [reload]);

  useEffect(() => {
    if (!running) return;
    const id = setInterval(() => setTick((n) => n + 1), 1000);
    return () => clearInterval(id);
  }, [running]);

  const resolvedTargetSec = (): number | null => {
    const custom = customMin.trim();
    if (custom) {
      const parsed = parsePositiveTargetMinutes(custom);
      if (parsed.ok) return parsed.minutes * 60;
      return null;
    }
    return targetMin > 0 ? targetMin * 60 : null;
  };

  const elapsedSec = running ? displayElapsedSec(running) : 0;
  void tick;
  const targetSec = running?.targetDurationSec ?? resolvedTargetSec();
  const progress = progressTowardTarget(elapsedSec, targetSec);

  const start = async () => {
    if (startLock.current) return;
    startLock.current = true;
    setBusy(true);
    setMsg(null);
    try {
      const db = await getDb();
      let target: number | null = null;
      const custom = customMin.trim();
      if (custom) {
        const parsed = parsePositiveTargetMinutes(custom);
        if (!parsed.ok) {
          setMsg('Durée invalide — indique un nombre de minutes positif.');
          return;
        }
        target = parsed.minutes * 60;
      } else {
        target = resolvedTargetSec();
        if (target == null) {
          setMsg('Choisis une durée cible.');
          return;
        }
      }
      const r = await startChallengeSession(db, 'no_screen', target);
      if (!r.ok) {
        setMsg('Un défi sans écran est déjà en cours.');
        return;
      }
      setClosePending(false);
      await reload();
      setMsg('Défi démarré — tu peux fermer l\'app, le temps sera recalculé au retour.');
    } catch (err) {
      setMsg(friendlyDbError(err));
    } finally {
      startLock.current = false;
      setBusy(false);
    }
  };

  const close = async (respected: boolean) => {
    if (!running || closeLock.current) return;
    closeLock.current = true;
    setBusy(true);
    setMsg(null);
    try {
      const db = await getDb();
      const r = await completeScreenChallenge(db, running.id, respected);
      if (!r.ok) {
        setMsg('Impossible de clôturer ce défi.');
        return;
      }
      setClosePending(false);
      await reload();
      if (respected) {
        notifyRealActionReward({ icon: '📵', actionLabel: 'Sans écran', realAction: r.realAction });
      }
      const reward = respected ? formatRealActionToast('Sans écran', r.realAction) : null;
      setMsg(reward ?? (respected ? 'Temps sans écran enregistré pour aujourd\'hui.' : 'Défi interrompu — durée conservée.'));
    } catch (err) {
      setMsg(friendlyDbError(err));
    } finally {
      closeLock.current = false;
      setBusy(false);
    }
  };

  return (
    <FantasyPanel accent>
      <Text style={styles.title}>Chrono sans écran</Text>
      <Body muted>
        Lance un défi, puis déclare « respecté » ou « interrompu » à l'arrêt. Tes minutes alimentent l'objectif sans écran du
        jour — pas de saisie manuelle en double si le chrono a tourné.
      </Body>
      {msg ? <Text style={styles.msg}>{msg}</Text> : null}

      {!running ? (
        <>
          <View style={styles.row}>
            {SCREEN_TARGET_MINUTES.map((m) => (
              <Chip
                key={m}
                label={`${m} min`}
                selected={targetMin === m && !customMin.trim()}
                onPress={() => {
                  setTargetMin(m);
                  setCustomMin('');
                }}
              />
            ))}
          </View>
          <Field
            value={customMin}
            onChangeText={setCustomMin}
            keyboardType="decimal-pad"
            placeholder="Autre durée (minutes)"
          />
          <Button label="Démarrer le chrono" onPress={() => void start()} disabled={busy} />
        </>
      ) : (
        <View style={styles.timerCard}>
          <Text style={styles.timer}>{formatChallengeHms(elapsedSec)}</Text>
          <Text style={styles.recordLine}>Record validé (historique) : {recordMin > 0 ? `${recordMin} min` : '—'}</Text>
          {progress != null ? (
            <ProgressBar
              progress={progress}
              label={`Vers la cible (${Math.round((targetSec ?? 0) / 60)} min)`}
            />
          ) : (
            <Body muted>Pas de cible — le temps s'accumule.</Body>
          )}
          {!closePending ? (
            <View style={styles.row}>
              <Button label="Arrêter" variant="secondary" disabled={busy} onPress={() => setClosePending(true)} />
            </View>
          ) : (
            <View style={styles.row}>
              <Button label="Respecté" disabled={busy} onPress={() => void close(true)} />
              <Button label="Interrompu" variant="ghost" disabled={busy} onPress={() => void close(false)} />
              <Button label="Annuler" variant="ghost" disabled={busy} onPress={() => setClosePending(false)} />
            </View>
          )}
        </View>
      )}
      <TrackerMonthCalendarSection today={today} loadDayVisuals={screenFreeMonthVisuals} />
    </FantasyPanel>
  );
}
