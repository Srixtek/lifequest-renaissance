import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AppState, Text, View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { Body, Button, Chip, Field, SecondaryLink } from './ui';
import { CollapsibleSection } from './CollapsibleSection';
import { spacing, typography, useThemedStyles } from './theme';
import { FantasyPanel } from './FantasyPanel';
import { ChronoPanelShell } from './ChronoPanelShell';
import { ProgressBar } from './ProgressBar';
import { getDb } from '../data/db/client';
import * as challengeSessionRepo from '../data/db/repositories/challengeSessionRepo';
import * as profileRepo from '../data/db/repositories/profileRepo';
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
import { SCREEN_FREE_MILESTONE_MINUTES, SCREEN_TARGET_MINUTES } from '../domain/models/challengeSession';
import { SCREEN_SESSION_MIN_SEC } from '../domain/services/realActionRewardPolicy';
import { alcoholLogicalDate } from '../domain/rules/alcohol';
import { friendlyDbError } from '../utils/dbErrors';
import { formatRealActionToast } from '../domain/services/realActionRewardPolicy';
import { notifyRealActionReward } from '../domain/services/rewardNotificationBridge';
import { TrackerMonthCalendarSection, screenFreeMonthVisuals } from './TrackerMonthCalendarSection';
import { TrackerDayDetailBlock } from './TrackerDayDetailBlock';
import { historicScreenFreeMilestones } from '@/src/domain/services/trackerDayDetailService';
import { ScreenFreeMilestoneBar } from './ScreenFreeMilestoneBar';
import { LIFESTYLE_PRODUCT } from '../config/lifestyleProduct';
import { TrackerHero, TrackerPrimaryAction, TrackerTimerRing } from './masterpiece/trackers';
import { MonitorOff } from 'lucide-react-native';

function formatMilestone(min: number): string {
  if (min >= 60) {
    const h = min / 60;
    return Number.isInteger(h) ? `${h} h` : `${h.toFixed(1)} h`;
  }
  return `${min} min`;
}

export function ScreenFreeTracker() {
  const styles = useThemedStyles((colors) => ({
    title: { ...typography.subtitle, color: colors.ink, marginBottom: spacing.xs },
    msg: { ...typography.caption, color: colors.gold, marginTop: spacing.sm },
    row: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginTop: spacing.md },
    timerCard: { marginTop: spacing.md, gap: spacing.sm },
    timer: { ...typography.timer, color: colors.ink, textAlign: 'center' },
    recordLine: { ...typography.caption, color: colors.muted, textAlign: 'center' },
    milestoneLine: { ...typography.caption, color: colors.muted, textAlign: 'center' },
    milestoneHit: { color: colors.goldBright, fontWeight: '700' },
    historicTitle: { ...typography.label, color: colors.gold, marginBottom: spacing.xs },
  }));

  const [tick, setTick] = useState(0);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [running, setRunning] = useState<Awaited<ReturnType<typeof getActiveChallenge>>>(null);
  const [recordMin, setRecordMin] = useState(0);
  const [targetMin, setTargetMin] = useState(30);
  const [customMin, setCustomMin] = useState('');
  const [goalOpen, setGoalOpen] = useState(false);
  const [closePending, setClosePending] = useState(false);
  const [today, setToday] = useState(alcoholLogicalDate(new Date(), undefined, 4));
  const [tz, setTz] = useState<string | undefined>();
  const [dayStartHour, setDayStartHour] = useState(4);
  const [calTick, setCalTick] = useState(0);
  const [historicMilestones, setHistoricMilestones] = useState<number[]>([]);
  const startLock = useRef(false);
  const closeLock = useRef(false);

  const reload = useCallback(async () => {
    const db = await getDb();
    setRunning(await getActiveChallenge(db, 'no_screen'));
    setRecordMin(await challengeSessionRepo.bestValidatedMinutes(db, 'no_screen'));
    setHistoricMilestones(await historicScreenFreeMilestones());
    const profile = await profileRepo.getProfile(db);
    const zone = profile?.timezone ?? undefined;
    const startHr = profile?.dayStartHour ?? 4;
    setTz(zone);
    setDayStartHour(startHr);
    setToday(alcoholLogicalDate(new Date(), zone, startHr));
    setCalTick((n) => n + 1);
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

  const resolvedGoalTargetSec = (): number | null => {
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
  const isFreeRun = running != null && running.targetDurationSec == null;
  const targetSec = running?.targetDurationSec ?? (goalOpen ? resolvedGoalTargetSec() : null);
  const progress = !isFreeRun ? progressTowardTarget(elapsedSec, targetSec) : null;

  const startFree = async () => {
    if (startLock.current) return;
    startLock.current = true;
    setBusy(true);
    setMsg(null);
    try {
      const db = await getDb();
      const r = await startChallengeSession(db, 'no_screen', null);
      if (!r.ok) {
        setMsg('Un défi sans écran est déjà en cours.');
        return;
      }
      setClosePending(false);
      await reload();
      setMsg('Chrono libre — ferme l\'app si tu veux, le temps reprendra au retour.');
    } catch (err) {
      setMsg(friendlyDbError(err));
    } finally {
      startLock.current = false;
      setBusy(false);
    }
  };

  const startWithGoal = async () => {
    if (startLock.current) return;
    startLock.current = true;
    setBusy(true);
    setMsg(null);
    try {
      const db = await getDb();
      const target = resolvedGoalTargetSec();
      if (target == null) {
        setMsg('Durée invalide — indique des minutes positives ou choisis un préréglage.');
        return;
      }
      const r = await startChallengeSession(db, 'no_screen', target);
      if (!r.ok) {
        setMsg('Un défi sans écran est déjà en cours.');
        return;
      }
      setClosePending(false);
      await reload();
      setMsg(`Objectif ${Math.round(target / 60)} min — bonne session hors écran.`);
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
      const eligible = respected && (r.session.durationSec ?? 0) >= SCREEN_SESSION_MIN_SEC;
      if (eligible) {
        notifyRealActionReward({ icon: '📵', actionLabel: 'Sans écran', realAction: r.realAction });
      }
      const reward = eligible ? formatRealActionToast('Sans écran', r.realAction) : null;
      if (reward) setMsg(reward);
      else if (respected && !eligible) {
        setMsg(`Session enregistrée (${Math.floor(r.session.durationSec / 60)} min) — il faut au moins ${SCREEN_SESSION_MIN_SEC / 60} min pour la récompense.`);
      } else {
        setMsg(respected ? 'Temps enregistré pour l\'habitude.' : 'Défi interrompu — durée conservée.');
      }
    } catch (err) {
      setMsg(friendlyDbError(err));
    } finally {
      closeLock.current = false;
      setBusy(false);
    }
  };

  const loadScreenMonth = useCallback(
    (start: string, end: string) => screenFreeMonthVisuals(start, end, tz, dayStartHour),
    [tz, dayStartHour],
  );

  const ringProgress =
    running && targetSec != null && targetSec > 0 ? progressTowardTarget(elapsedSec, targetSec) : 0;

  return (
    <View>
      {LIFESTYLE_PRODUCT ? (
        <TrackerHero
          testID="habit-tracker-sans_ecran-experience"
          kicker="Sans écran"
          icon={MonitorOff}
          subtitle={`Record validé : ${recordMin} min · pas de contrôle système Android`}
        >
          {running ? (
            <>
              <TrackerTimerRing
                testID="habit-tracker-sans_ecran-timer"
                timerLabel={formatChallengeHms(elapsedSec)}
                progress={ringProgress ?? 0}
                caption="Session en cours"
              />
              {isFreeRun ? (
                <ScreenFreeMilestoneBar elapsedSec={elapsedSec} />
              ) : progress != null ? (
                <ProgressBar progress={progress} label={`Objectif · ${Math.round((targetSec ?? 0) / 60)} min`} />
              ) : null}
              {!closePending ? (
                <View style={styles.row}>
                  <Button label="Terminer" variant="secondary" disabled={busy} onPress={() => setClosePending(true)} />
                </View>
              ) : (
                <View style={styles.row}>
                  <Button label="Respecté" disabled={busy} onPress={() => void close(true)} />
                  <Button label="Interrompu" variant="ghost" disabled={busy} onPress={() => void close(false)} />
                  <SecondaryLink label="Annuler" onPress={() => setClosePending(false)} />
                </View>
              )}
            </>
          ) : (
            <>
              <TrackerPrimaryAction
                testID="habit-tracker-sans_ecran-actions"
                actions={[
                  { id: 'free', label: 'Chrono libre', onPress: () => void startFree(), disabled: busy },
                  {
                    id: 'goal',
                    label: `Défi ${targetMin} min`,
                    variant: 'secondary',
                    onPress: () => void startWithGoal(),
                    disabled: busy,
                  },
                ]}
              />
              <CollapsibleSection title="Défi avec objectif (optionnel)" open={goalOpen} onOpenChange={setGoalOpen}>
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
              </CollapsibleSection>
            </>
          )}
          {msg ? <Text style={styles.msg}>{msg}</Text> : null}
        </TrackerHero>
      ) : (
      <ChronoPanelShell
        title="Chrono sans écran"
        intro={`Démarre un chrono libre ou un défi avec objectif. Succès enregistré à partir de ${SCREEN_SESSION_MIN_SEC / 60} min.`}
        accent
        msg={msg}
      >
        {!running ? (
          <>
            <Button label="Démarrer le chrono libre" onPress={() => void startFree()} disabled={busy} />
            <CollapsibleSection title="Défi avec objectif (optionnel)" open={goalOpen} onOpenChange={setGoalOpen}>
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
              <Button label="Démarrer avec objectif" variant="secondary" onPress={() => void startWithGoal()} disabled={busy} />
            </CollapsibleSection>
          </>
        ) : (
          <View style={styles.timerCard}>
            <Text style={styles.timer}>{formatChallengeHms(elapsedSec)}</Text>
            <Text style={styles.recordLine}>Record validé : {recordMin > 0 ? `${recordMin} min` : '—'}</Text>
            {isFreeRun ? (
              <ScreenFreeMilestoneBar elapsedSec={elapsedSec} />
            ) : progress != null ? (
              <ProgressBar progress={progress} label={`Objectif · ${Math.round((targetSec ?? 0) / 60)} min`} />
            ) : null}
            {!closePending ? (
              <View style={styles.row}>
                <Button label="Terminer" variant="secondary" disabled={busy} onPress={() => setClosePending(true)} />
              </View>
            ) : (
              <View style={styles.row}>
                <Button label="Respecté" disabled={busy} onPress={() => void close(true)} />
                <Button label="Interrompu" variant="ghost" disabled={busy} onPress={() => void close(false)} />
                <SecondaryLink label="Annuler" onPress={() => setClosePending(false)} />
              </View>
            )}
          </View>
        )}
      </ChronoPanelShell>
      )}

      <FantasyPanel>
        <Text style={styles.historicTitle}>Succès validés (historique)</Text>
        <Body muted>Depuis tes sessions validées — annulées ou interrompues ne comptent pas.</Body>
        <Text style={styles.milestoneLine}>
          {SCREEN_FREE_MILESTONE_MINUTES.map((m, i) => (
            <Text key={m}>
              {i > 0 ? ' · ' : ''}
              <Text style={historicMilestones.includes(m) ? styles.milestoneHit : undefined}>{formatMilestone(m)}</Text>
            </Text>
          ))}
        </Text>
        <ProgressBar
          progress={historicMilestones.length / SCREEN_FREE_MILESTONE_MINUTES.length}
          label={`${historicMilestones.length}/${SCREEN_FREE_MILESTONE_MINUTES.length} paliers validés (record ${recordMin} min)`}
        />
      </FantasyPanel>

      <FantasyPanel>
        <TrackerMonthCalendarSection
          today={today}
          loadDayVisuals={loadScreenMonth}
          title="Calendrier sans écran"
          refreshToken={calTick}
          renderDayDetail={(d) => (
            <TrackerDayDetailBlock category="screen_free" localDate={d} timeZone={tz} dayStartHour={dayStartHour} refreshToken={calTick} />
          )}
        />
      </FantasyPanel>
    </View>
  );
}