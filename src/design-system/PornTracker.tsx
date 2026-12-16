import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { Body, Button, Chip } from './ui';
import { spacing, typography, useThemedStyles } from './theme';
import { FantasyPanel } from './FantasyPanel';
import { ProgressBar } from './ProgressBar';
import { AbstinenceChronoPanel } from './AbstinenceChronoPanel';
import { CollapsibleSection } from './CollapsibleSection';
import { getDb } from '../data/db/client';
import {
  amendLastDeclarationTime,
  claimPornRewards,
  closePornMainVoluntary,
  declareCraving,
  declarePornRelapse,
  getPornTrackerDashboard,
  resolveCraving,
  startPornMainSession,
  undoLastDeclaration,
  voidPornSession,
  type CravingFormat,
  type PornTrackerDashboard,
} from '../domain/services/pornTrackerService';
import { formatChallengeHms } from '../domain/rules/challengeDuration';
import {
  claimOfferTexts,
  compactTierTimeline,
  formatDuration,
  safeElapsedSec,
  stepLabel,
  stepsReachedForPolicy,
  PORN_STEP_GOLD,
} from '../domain/rules/pornMain';
import { notifyChronoGoldClaim } from '../domain/services/rewardNotificationBridge';
import { friendlyDbError } from '../utils/dbErrors';
import { alcoholLogicalDate } from '../domain/rules/alcohol';
import * as profileRepo from '../data/db/repositories/profileRepo';
import { TrackerMonthCalendarSection, pornMonthVisuals } from './TrackerMonthCalendarSection';
import { TrackerDayDetailBlock } from './TrackerDayDetailBlock';
import { PornLongRecordRail } from './PornLongRecordRail';
import { pornLongRecordRailNodes } from '../domain/rules/pornLongRecord';
import { LIFESTYLE_PRODUCT } from '../config/lifestyleProduct';
import { AbstinenceTrackerExperience } from './masterpiece/trackers';
import {
  chipsToFallbackRail,
  milestoneRailNodes,
  milestoneRailNodesFromClaimedSteps,
  type MilestoneRailNode,
} from '../domain/rules/abstinenceMilestone';
function formatWhen(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString('fr-FR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
}

function outcomeLabel(outcome: string): string {
  if (outcome === 'success') return 'Tenu';
  if (outcome === 'failure') return 'Cédé';
  if (outcome === 'unknown') return 'Non renseigné';
  return outcome;
}

const REWARDS_CLAIMED_MSG =
  'Correction refusée : des paliers ou bonus de cette période sont déjà validés (l\'or est définitif). Choisis une heure qui les conserve, ou laisse l\'intervalle tel quel.';
const REWARDS_CLAIMED_MSG_LIFESTYLE =
  'Correction refusée : des paliers validés ne peuvent plus être modifiés. Choisis une heure qui les conserve, ou laisse l\'intervalle tel quel.';
const rewardsClaimedMsg = () => (LIFESTYLE_PRODUCT ? REWARDS_CLAIMED_MSG_LIFESTYLE : REWARDS_CLAIMED_MSG);

const PAST_PRESETS: Array<{ label: string; minutes: number }> = [
  { label: 'il y a 15 min', minutes: 15 },
  { label: 'il y a 1 h', minutes: 60 },
  { label: 'il y a 3 h', minutes: 180 },
];

export function PornTracker({ abstinenceMode = false }: { abstinenceMode?: boolean } = {}) {
  const styles = useThemedStyles((colors) => ({
  kicker: { ...typography.label, color: colors.muted, textAlign: 'center' },
  timer: { ...typography.timer, color: colors.ember, textAlign: 'center', marginVertical: spacing.sm },
  idle: { ...typography.subtitle, color: colors.goldBright, textAlign: 'center', marginTop: spacing.sm },
  rowTop: { marginTop: spacing.sm },
  row: { flexDirection: 'row', flexWrap: 'wrap', marginTop: spacing.sm, gap: spacing.xs },
  recordRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: spacing.md,
    paddingTop: spacing.sm,
    borderTopWidth: 1,
    borderTopColor: colors.line,
  },
  recordLabel: { ...typography.caption, color: colors.muted },
  recordValue: { ...typography.subtitle, color: colors.gold },
  recordLive: { ...typography.caption, color: colors.success, marginTop: 2 },
  claimPeriod: { ...typography.caption, color: colors.muted, marginBottom: 4 },
  claimBox: {
    marginTop: spacing.md,
    padding: spacing.sm,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: colors.goldDim,
    backgroundColor: colors.cardHighlight,
  },
  gold: { color: colors.goldBright, fontWeight: '700' },
  msg: { ...typography.body, color: colors.ember, marginTop: spacing.sm },
  warn: { ...typography.caption, color: colors.warn, marginTop: spacing.sm },
  actions: { flexDirection: 'row', gap: spacing.sm, marginTop: spacing.md },
  actionCell: { flex: 1 },
  panelTitle: { ...typography.subtitle, color: colors.gold, marginBottom: spacing.xs },
  cravingTimer: { ...typography.title, color: colors.ember, textAlign: 'center', marginVertical: spacing.xs },
  rewards: { marginTop: spacing.md },
  rewardLine: { ...typography.caption, color: colors.ink, marginTop: 2 },
  small: { ...typography.caption, color: colors.muted, marginTop: 4 },
  histLine: { ...typography.caption, color: colors.ink, marginTop: 4 },
  histVoid: { color: colors.muted, textDecorationLine: 'line-through' },
  tierRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs, marginTop: spacing.sm, justifyContent: 'center' },
  tierChip: {
    paddingHorizontal: spacing.sm,
    paddingVertical: 4,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.card,
  },
  tierReached: { borderColor: colors.success, backgroundColor: colors.cardHighlight },
  tierNext: { borderColor: colors.gold, backgroundColor: colors.cardHighlight },
  tierChipText: { ...typography.caption, color: colors.ink },
}));

  const router = useRouter();
  const [dash, setDash] = useState<PornTrackerDashboard | null>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [confirmSessionId, setConfirmSessionId] = useState<string | null>(null);
  const [cravingChoice, setCravingChoice] = useState(false);
  const [claimsOpen, setClaimsOpen] = useState(false);
  const [calTick, setCalTick] = useState(0);
  const [logicalToday, setLogicalToday] = useState(() => alcoholLogicalDate(new Date(), undefined, 4));
  const [tz, setTz] = useState<string | undefined>();
  const lock = useRef(false);

  useEffect(() => {
    if (dash?.claims.some((c) => c.stepsPending > 0 || c.recordsPending.length > 0 || c.creditableGold > 0)) {
      setClaimsOpen(true);
    }
  }, [dash?.claims]);

  const reload = useCallback(async () => {
    try {
      const db = await getDb();
      const profile = await profileRepo.getProfile(db);
      const zone = profile?.timezone ?? undefined;
      const dayStart = profile?.dayStartHour ?? 4;
      setTz(zone);
      setLogicalToday(alcoholLogicalDate(new Date(), zone, dayStart));
      setDash(await getPornTrackerDashboard(db));
      setNowMs(Date.now());
      setCalTick((n) => n + 1);
    } catch (err) {
      setMsg(friendlyDbError(err));
    }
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

  const ticking = dash?.active != null || dash?.craving != null;
  useEffect(() => {
    if (!ticking) return;
    const id = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(id);
  }, [ticking]);

  const activeElapsed = dash?.active ? safeElapsedSec(dash.active.startedAt, nowMs) : null;
  const reachedSteps = activeElapsed
    ? stepsReachedForPolicy(activeElapsed.sec, dash?.activeTierPolicy ?? 'legacy_30m')
    : 0;
  const lastReached = useRef(0);
  useEffect(() => {
    if (reachedSteps !== lastReached.current) {
      lastReached.current = reachedSteps;
      if (reachedSteps > 0) void reload();
    }
  }, [reachedSteps, reload]);

  const run = async (fn: () => Promise<void>) => {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    try {
      await fn();
    } catch (err) {
      setMsg(friendlyDbError(err));
    } finally {
      lock.current = false;
      setBusy(false);
      await reload();
    }
  };

  const start = () =>
    run(async () => {
      const db = await getDb();
      const r = await startPornMainSession(db);
      if (!r.ok) {
        setMsg('Un ancien chrono pornographie (record / intervalle) est en cours : termine-le depuis « Anciens défis » avant de démarrer.');
        return;
      }
      setConfirmSessionId(null);
      setMsg(r.alreadyActive ? 'Le chrono tourne déjà.' : 'Chrono lancé. Tu peux fermer l\'app : le temps est calculé depuis l\'heure de départ.');
    });

  const terminerVoluntary = () =>
    run(async () => {
      const db = await getDb();
      const r = await closePornMainVoluntary(db);
      if (!r.ok) {
        setMsg(
          r.code === 'no_active'
            ? 'Aucun chrono en cours.'
            : r.code === 'clock_anomaly'
              ? 'Horloge incohérente : corrige l\'heure du téléphone.'
              : 'Clôture impossible.',
        );
        return;
      }
      setConfirmSessionId(r.sessionId);
      setClaimsOpen(true);
      const parts = [`Période : ${formatDuration(r.durationSec)}.`];
      if (r.newRecord) parts.push('Nouveau record !');
      if (r.unclaimedSteps > 0) parts.push(`${r.unclaimedSteps} palier(s) à confirmer.`);
      setMsg(parts.join(' '));
      notifyChronoGoldClaim('🎬', 'Session terminée', 0, { detail: parts.join(' ') });
    });

  const relapsed = (minutesAgo = 0) =>
    run(async () => {
      const db = await getDb();
      const now = new Date();
      const r = await declarePornRelapse(db, {
        now,
        endedAt: minutesAgo > 0 ? new Date(now.getTime() - minutesAgo * 60_000) : undefined,
      });
      if (!r.ok) {
        setMsg(
          r.code === 'no_active'
            ? 'Aucun chrono en cours — déjà enregistré.'
            : r.code === 'clock_anomaly'
              ? 'L\'horloge du téléphone semble décalée : annule ce chrono puis relance-le.'
              : r.code === 'rewards_claimed'
                ? rewardsClaimedMsg()
                : r.code === 'craving_close_failed'
                  ? 'Rien n\'a été modifié : l\'envie en cours n\'a pas pu être clôturée. Réessaie.'
                  : 'Heure incohérente (avant le départ ou dans le futur).',
        );
        return;
      }
      setConfirmSessionId(null);
      const parts = [`Enregistré : ${formatDuration(r.durationSec)} sans consommation. Ce n'est pas un échec définitif.`];
      if (r.newRecord) parts.push('Nouveau record personnel !');
      if (r.unclaimedSteps > 0) parts.push(`${r.unclaimedSteps} palier(s) à confirmer ci-dessous.`);
      setMsg(parts.join(' '));
    });

  const undo = () =>
    run(async () => {
      const db = await getDb();
      const r = await undoLastDeclaration(db);
      setMsg(r.ok ? 'Déclaration annulée : le chrono reprend là où il en était.' : 'Impossible d\'annuler (un chrono est déjà en cours).');
    });

  const amend = (minutes: number) =>
    run(async () => {
      const db = await getDb();
      const r = await amendLastDeclarationTime(db, new Date(Date.now() - minutes * 60_000));
      setMsg(
        r.ok
          ? `Heure corrigée : ${formatDuration(r.durationSec)} sans consommation. L'ancienne heure est conservée.`
          : r.code === 'rewards_claimed'
            ? rewardsClaimedMsg()
            : 'Cette heure n\'est pas possible (avant le départ ou après la déclaration).',
      );
    });

  const cancelActive = () =>
    run(async () => {
      if (!dash?.active) return;
      const db = await getDb();
      const r = await voidPornSession(db, dash.active.id);
      setMsg(
        r.ok
          ? 'Chrono annulé (gardé dans l\'historique, hors record).'
          : r.code === 'rewards_claimed'
            ? LIFESTYLE_PRODUCT
              ? 'Annulation refusée : des paliers validés sur ce chrono. Utilise « J\'ai cédé » pour le clôturer.'
              : 'Annulation refusée : des paliers ou bonus de ce chrono sont déjà validés (l\'or est définitif). Utilise « J\'ai cédé » pour le clôturer.'
            : 'Rien à annuler.',
      );
    });

  const claim = (sessionId: string) =>
    run(async () => {
      const db = await getDb();
      const r = await claimPornRewards(db, { confirmed: true, sessionId });
      setConfirmSessionId(null);
      if (r.ok) {
        setMsg(r.message);
        notifyChronoGoldClaim('🎬', 'Palier pornographie', r.grantedGold, {
          capReached: r.capReached,
          detail: r.message,
          grossGold: r.grossGold,
          debtAbsorbed: r.debtAbsorbed,
        });
      } else if (r.code === 'nothing_to_claim') setMsg('Rien de nouveau à récupérer pour cette période.');
      else if (r.code === 'session_unavailable') setMsg('Cette période a changé entre-temps : vérifie-la puis réessaie.');
      else setMsg('Horloge incohérente : rien n\'a été crédité.');
    });

  const craving = (format: CravingFormat) =>
    run(async () => {
      const db = await getDb();
      const r = await declareCraving(db, format);
      setCravingChoice(false);
      if (r.ok) {
        setMsg(
          LIFESTYLE_PRODUCT
            ? 'Envie notée. Respire, tu peux la laisser passer — rien à récupérer pour une simple déclaration.'
            : 'Envie notée. Respire, tu peux la laisser passer — aucun or pour avoir seulement déclaré.',
        );
        return;
      }
      if (r.code === 'already_running') setMsg('Une envie est déjà en cours de traitement.');
      else if (r.code === 'session_busy') setMsg('Un autre chrono « sans consommation » est actif ailleurs : termine-le d\'abord.');
      else setMsg('Impossible de lancer le défi envie pour le moment.');
    });

  const resolve = (outcome: 'held' | 'gave_in' | 'skip') =>
    run(async () => {
      if (!dash?.craving) return;
      const db = await getDb();
      const r = await resolveCraving(db, dash.craving.attemptId, outcome);
      if (!r.ok) {
        setMsg(
          r.code === 'too_early'
            ? 'Pas encore : attends la fin du compte à rebours pour valider.'
            : r.code === 'not_found'
              ? 'Cette envie est déjà clôturée (par exemple après « J\'ai cédé ») : rien à valider.'
              : 'Clôture impossible, réessaie.',
        );
        return;
      }
      if (outcome === 'held') {
        setMsg(
          r.goldGranted
            ? LIFESTYLE_PRODUCT
              ? `Envie surmontée, bravo ! +${r.goldAmount} pts motivation.`
              : `Envie surmontée, bravo ! +${r.goldAmount} or (récompense unique pour ce palier de défi).`
            : LIFESTYLE_PRODUCT
              ? 'Envie surmontée, bravo ! Pas de points cette fois (palier déjà récompensé ou plafond du jour).'
              : 'Envie surmontée, bravo ! Pas d\'or cette fois (récompense déjà obtenue pour ce palier, ou plafond du jour).',
        );
      } else if (outcome === 'gave_in') {
        setMsg(
          r.mainClosed
            ? 'Noté sans jugement. Ton chrono a été clôturé : tu peux repartir quand tu veux.'
            : 'Noté sans jugement. Tu peux relancer le chrono quand tu veux.',
        );
      } else {
        setMsg('Envie laissée non renseignée — aucun résultat enregistré.');
      }
    });

  if (!dash) {
    return (
      <FantasyPanel accent>
        <Body muted>Chargement du chrono…</Body>
      </FantasyPanel>
    );
  }

  const active = dash.active;
  const elapsed = activeElapsed?.sec ?? 0;
  const claimedRecordMinutes = new Set<number>(dash.claimedRecordMinutes);
  const pendingRecordMinutes = new Set<number>();
  for (const c of dash.claims) {
    for (const rec of c.recordsPending) pendingRecordMinutes.add(rec.minutes);
  }
  const longRecordNodes = pornLongRecordRailNodes(elapsed, claimedRecordMinutes, pendingRecordMinutes);
  const recordShown = active ? Math.max(dash.bestClosedSec, elapsed) : dash.bestClosedSec;
  const recordDefinitive = dash.bestClosedSec;
  const activeClaim = dash.claims.find((c) => c.sessionActive) ?? dash.claims[0] ?? null;
  const cravingRemaining = dash.craving ? Math.max(0, dash.craving.targetSec - safeElapsedSec(dash.craving.startedAt, nowMs).sec) : 0;
  const cravingElapsed = dash.craving ? safeElapsedSec(dash.craving.startedAt, nowMs).sec : 0;
  const claimedByStep = new Map(
    Object.entries(dash.activeClaimedSteps).map(([k, v]) => [Number(k), Number(v)]),
  );
  const stepsPending = activeClaim?.stepsPending ?? 0;
  const tierPolicy = dash.activeTierPolicy;
  let lifestyleRail: MilestoneRailNode[] = [];
  if (LIFESTYLE_PRODUCT && abstinenceMode && active && !activeElapsed?.anomaly) {
    const reached = stepsReachedForPolicy(elapsed, tierPolicy);
    if (claimedByStep.size > 0) {
      lifestyleRail = milestoneRailNodesFromClaimedSteps(reached, claimedByStep, {
        label: stepLabel,
        maxNodes: 7,
      });
    } else if (stepsPending > 0) {
      lifestyleRail = milestoneRailNodes(elapsed, stepsPending, { maxNodes: 7 });
    } else {
      lifestyleRail = chipsToFallbackRail(compactTierTimeline(elapsed, 7, tierPolicy));
    }
  }

  const milestoneClaim = (step: number) => {
    if (!activeClaim) return;
    void run(async () => {
      const db = await getDb();
      const r = await claimPornRewards(db, {
        confirmed: true,
        sessionId: activeClaim.sessionId,
        onlyStep: step,
      });
      if (r.ok) {
        setMsg(r.message);
        notifyChronoGoldClaim('🔒', 'Palier', r.grantedGold, {
          capReached: r.capReached,
          detail: r.message,
          grossGold: r.grossGold,
          debtAbsorbed: r.debtAbsorbed,
        });
      } else if (r.code === 'nothing_to_claim') setMsg('Ce palier est déjà validé ou pas encore atteint.');
      else setMsg('Validation impossible pour ce palier.');
    });
  };

  return (
    <View>
      {LIFESTYLE_PRODUCT && abstinenceMode ? (
        <AbstinenceTrackerExperience
          testID="habit-tracker-porn-experience"
          kicker={active ? 'Abstinence en cours' : 'Suivi discret'}
          idleTitle="Démarre le chrono quand tu es prêt"
          timerHms={formatChallengeHms(elapsed)}
          active={!!active}
          progress={dash.next?.progress ?? 0}
          nextPalierLabel={dash.next?.label}
          remainingLabel={dash.next ? formatDuration(dash.next.remainingSec) : undefined}
          recordShown={recordShown}
          recordDefinitive={recordDefinitive}
          recordFormatted={formatDuration(recordShown)}
          stepsPending={stepsPending}
          creditableNow={activeClaim?.creditableGold ?? 0}
          clockAnomaly={!!activeElapsed?.anomaly}
          railNodes={lifestyleRail}
          busy={busy}
          msg={msg}
          onStart={() => void start()}
          onClaimAll={
            activeClaim && stepsPending > 0 ? () => void claim(activeClaim.sessionId) : undefined
          }
          onMilestonePress={milestoneClaim}
          primaryActions={[
            {
              id: 'end',
              label: 'Terminer',
              variant: 'neutral',
              onPress: () => void terminerVoluntary(),
            },
            { id: 'miss', label: "J'ai rechuté", variant: 'ghost', onPress: () => void cancelActive() },
          ]}
        />
      ) : (
        <AbstinenceChronoPanel
        kind="porn"
        active={!!active}
        timerHms={formatChallengeHms(elapsed)}
        elapsedSec={elapsed}
        recordShown={recordShown}
        recordDefinitive={recordDefinitive}
        clockAnomaly={!!activeElapsed?.anomaly}
        next={dash.next}
        stepGold={PORN_STEP_GOLD}
        stepsPending={activeClaim?.stepsPending ?? 0}
        creditableNow={activeClaim?.creditableGold ?? 0}
        onStart={() => void start()}
        busy={busy}
        msg={msg}
        claimedByStep={new Map(
          Object.entries(dash.activeClaimedSteps).map(([k, v]) => [Number(k), Number(v)]),
        )}
        onClaimAll={
          activeClaim && activeClaim.stepsPending > 0
            ? () => void claim(activeClaim.sessionId)
            : undefined
        }
        onMilestonePress={(step) => {
          if (!activeClaim) return;
          void run(async () => {
            const db = await getDb();
            const r = await claimPornRewards(db, {
              confirmed: true,
              sessionId: activeClaim.sessionId,
              onlyStep: step,
            });
            if (r.ok) {
              setMsg(r.message);
              notifyChronoGoldClaim('🎬', 'Palier pornographie', r.grantedGold, {
          capReached: r.capReached,
          detail: r.message,
          grossGold: r.grossGold,
          debtAbsorbed: r.debtAbsorbed,
        });
            } else if (r.code === 'nothing_to_claim') setMsg('Ce palier est déjà validé ou pas encore atteint.');
            else setMsg('Validation impossible pour ce palier.');
          });
        }}
      />
      )}

      {active && longRecordNodes.length > 0 ? <PornLongRecordRail nodes={longRecordNodes} /> : null}

      {!LIFESTYLE_PRODUCT || !abstinenceMode ? (
        active ? (
          <View style={styles.actions}>
            <View style={styles.actionCell}>
              <Button
                label="Terminer"
                variant="neutral"
                onPress={() => void (abstinenceMode ? terminerVoluntary() : relapsed())}
                disabled={busy}
              />
            </View>
            <View style={styles.actionCell}>
              <Button label="J'ai raté" variant="ghost" onPress={() => void cancelActive()} disabled={busy} />
            </View>
          </View>
        ) : null
      ) : null}
      {active && !dash.craving ? (
        <Button label="Repousser une envie" variant="secondary" onPress={() => setCravingChoice(true)} disabled={busy} />
      ) : null}

      {dash.craving ? (
        <FantasyPanel>
          <Text style={styles.panelTitle}>
            {dash.craving.format === 'breathing' ? 'Respiration' : 'Envie'}
          </Text>
          <Text style={styles.cravingTimer}>
            {cravingRemaining > 0 ? formatChallengeHms(cravingRemaining) : 'Terminé'}
          </Text>
          <ProgressBar progress={dash.craving.targetSec > 0 ? Math.min(1, cravingElapsed / dash.craving.targetSec) : 0} />
          <View style={styles.row}>
            <Button label="J'ai tenu" onPress={() => void resolve('held')} disabled={busy || cravingRemaining > 0} />
            <Button label="J'ai cédé" variant="neutral" onPress={() => void resolve('gave_in')} disabled={busy} />
          </View>
        </FantasyPanel>
      ) : null}

      {!dash.craving && !active ? (
        <View style={styles.rowTop}>
          <Button
            label="Repousser une envie"
            variant="secondary"
            onPress={() => setCravingChoice(true)}
            disabled={busy}
          />
        </View>
      ) : null}

      {cravingChoice && !dash.craving ? (
        <FantasyPanel>
          <Text style={styles.panelTitle}>Repousser une envie</Text>
          <View style={styles.row}>
            <Button label="Chrono court" onPress={() => void craving('delay_craving')} disabled={busy} />
            <Button label="Respirer 3 min" variant="secondary" onPress={() => void craving('breathing')} disabled={busy} />
            <Button label="Fermer" variant="ghost" onPress={() => setCravingChoice(false)} disabled={busy} />
          </View>
        </FantasyPanel>
      ) : null}

      {!abstinenceMode && dash.legacyTimerRunning && !active ? (
        <Text style={styles.warn}>Un ancien chrono pornographie est en cours : termine-le dans « Options chrono ».</Text>
      ) : null}

      {dash.claims.length > 0 ? (
        <CollapsibleSection title="Paliers à confirmer" hint={`${dash.claims.length}`} open={claimsOpen} onOpenChange={setClaimsOpen}>
          {dash.claims.map((c) => {
            const texts = claimOfferTexts({
              stepsPending: c.stepsPending,
              recordBonusCount: c.recordsPending.length,
              creditableGold: c.creditableGold,
              dailyGoldRemaining: dash.dailyGoldRemaining,
              dailyGoldCap: dash.dailyGoldCap,
              tierPolicy: c.tierPolicy,
            });
            return (
              <View key={c.sessionId} style={styles.claimBox}>
                <Text style={styles.claimPeriod}>
                  {c.endedAt ? 'Intervalle terminé' : 'Chrono en cours'} · {formatDuration(c.confirmedSec)}
                </Text>
                {confirmSessionId === c.sessionId ? (
                  <View style={styles.row}>
                    <Button label={texts.confirmLabel} onPress={() => void claim(c.sessionId)} disabled={busy} />
                    <Button label="Annuler" variant="ghost" onPress={() => setConfirmSessionId(null)} disabled={busy} />
                  </View>
                ) : (
                  <>
                    <Body muted={texts.zeroGold}>{texts.summary}</Body>
                    <Button
                      label={
                        texts.zeroGold
                          ? LIFESTYLE_PRODUCT
                            ? 'Valider sans points'
                            : 'Valider sans or'
                          : 'Confirmer et récupérer'
                      }
                      onPress={() => setConfirmSessionId(c.sessionId)}
                      disabled={busy}
                    />
                  </>
                )}
              </View>
            );
          })}
        </CollapsibleSection>
      ) : null}

      <CollapsibleSection title="Options chrono" hint="Corrections, historique">
        {dash.lastClosed && !active && dash.lastClosed.canUndo ? (
          <Button label="Annuler la dernière clôture (erreur)" variant="ghost" compact onPress={() => void undo()} disabled={busy} />
        ) : null}
        {!abstinenceMode && dash.lastClosed && !active ? (
          <View style={styles.row}>
            {PAST_PRESETS.map((p) => (
              <Chip key={p.minutes} label={`Cédé ${p.label}`} onPress={() => void amend(p.minutes)} />
            ))}
          </View>
        ) : null}
        {!abstinenceMode && active ? (
          <>
            <Body muted>Déclarer une rechute à une heure passée :</Body>
            <View style={styles.row}>
              {PAST_PRESETS.map((p) => (
                <Chip key={p.minutes} label={p.label} onPress={() => void relapsed(p.minutes)} />
              ))}
            </View>
          </>
        ) : null}
        {dash.history.length > 0 ? (
          <>
            <Text style={[styles.panelTitle, { marginTop: spacing.sm }]}>Intervalles récents</Text>
            {dash.history.slice(0, 5).map((h) => (
              <Text key={h.id} style={[styles.histLine, h.voided && styles.histVoid]}>
                {formatWhen(h.startedAt)} → {h.endedAt ? formatWhen(h.endedAt) : '…'} ·{' '}
                {h.voided ? 'annulé' : formatDuration(h.durationSec)}
              </Text>
            ))}
          </>
        ) : null}
        {dash.recentCravings.length > 0 ? (
          <>
            <Text style={[styles.panelTitle, { marginTop: spacing.sm }]}>Envies récentes</Text>
            {dash.recentCravings.slice(0, 3).map((a) => (
              <Text key={a.id} style={styles.histLine}>
                {formatWhen(a.startedAt)} · {outcomeLabel(a.outcome)}
              </Text>
            ))}
          </>
        ) : null}
        <Button label="Défis adaptatifs" variant="ghost" onPress={() => router.push('/tools/porn-adaptive')} />
      </CollapsibleSection>

      {dash ? (
        <CollapsibleSection title="Calendrier du mois" hint="lun–dim" defaultOpen={false}>
          <TrackerMonthCalendarSection
            today={logicalToday}
            loadDayVisuals={pornMonthVisuals}
            refreshToken={calTick}
            renderDayDetail={(d) => (
              <TrackerDayDetailBlock category="porn" localDate={d} timeZone={tz} refreshToken={calTick} />
            )}
          />
        </CollapsibleSection>
      ) : null}
    </View>
  );
}
