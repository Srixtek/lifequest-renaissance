import { useCallback, useEffect, useRef, useState } from 'react';
import { Pressable, Text, View, useWindowDimensions } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { spacing, typography, useThemedStyles } from './theme';
import { Body, Button } from './ui';
import { getDb } from '../data/db/client';
import { useAppStore } from '../state/appStore';
import { formatDuration as formatVapeDuration, safeElapsedSec } from '../domain/rules/vapeMain';
import { formatDuration as formatAlcoholDuration } from '../domain/rules/alcoholMain';
import {
  claimVapeRewards,
  closeVapeMainVoluntary,
  getVapeTrackerDashboard,
  startVapeMainSession,
  voidVapeSession,
} from '../domain/services/vapeTrackerService';
import {
  claimPornRewards,
  closePornMainVoluntary,
  getPornTrackerDashboard,
  startPornMainSession,
  voidPornSession,
} from '../domain/services/pornTrackerService';
import {
  claimAlcoholAbstinenceRewards,
  closeAlcoholAbstinenceVoluntary,
  getAlcoholAbstinenceDashboard,
  startAlcoholAbstinenceSession,
  voidAlcoholAbstinenceSession,
} from '../domain/services/alcoholAbstinenceService';
import type { HabitCategoryId } from '../domain/models/types';
import * as challengeSessionRepo from '../data/db/repositories/challengeSessionRepo';
import { CHALLENGE_TYPE_LABELS, type ChallengeType } from '../domain/models/challengeSession';
import {
  completeScreenChallenge,
  completeSportChallenge,
  completeVapeChallenge,
  interruptVapeChallenge,
  startChallengeSession,
} from '../domain/services/challengeService';
import { notifyChronoGoldClaim } from '../domain/services/rewardNotificationBridge';
import { friendlyDbError } from '../utils/dbErrors';
import { LIFESTYLE_PRODUCT } from '../config/lifestyleProduct';
import {
  computeCampChronoProjection,
  type CampChronoProjection,
} from '../domain/services/campChronoProjection';
import { listCampPersonalChronos } from '../domain/services/campPersonalChronoService';
import {
  finishPersonalQuestTimer,
  startPersonalQuestTimer,
} from '../domain/services/personalQuestService';
import { claimRenewableQuest } from '../domain/services/renewableQuestService';
import { MasterpieceCampChronoCard } from './masterpiece/MasterpieceCampChronoCard';
import { MasterpieceCard } from './masterpiece/MasterpieceCard';

type CardKind = 'vape' | 'porn' | 'alcohol' | 'screen' | 'challenge' | 'personal';

type ChronoCard = {
  id: string;
  label: string;
  category: HabitCategoryId;
  kind: CardKind;
  startedAt: string | null;
  format: 'vape' | 'alcohol';
  tickLabel: string;
  challengeSessionId?: string;
  challengeType?: ChallengeType;
  pendingClaims: number;
  stepsPending: number;
  claimedSteps: Record<number, number>;
  targetDurationSec: number | null;
  claimSessionId?: string;
  activeSessionId?: string;
  personalInstanceId?: string;
};

type DisplayRow = ChronoCard & { tickLabel: string; projection: CampChronoProjection | null };

function enrichDisplayRow(card: ChronoCard, nowMs: number): DisplayRow {
  const tickLabel =
    card.kind === 'screen' && !card.startedAt
      ? 'Chrono disponible'
      : formatRow(card, nowMs);
  const projection = computeCampChronoProjection({
    kind: card.kind,
    startedAt: card.startedAt,
    nowMs,
    stepsPending: card.stepsPending,
    claimedSteps: card.claimedSteps,
    timeFormat: card.format,
    targetDurationSec: card.targetDurationSec,
  });
  return { ...card, tickLabel, projection };
}

function lifestylePointsFromClaim(r: { lifestylePoints?: number }): number | undefined {
  return typeof r.lifestylePoints === 'number' && r.lifestylePoints > 0 ? r.lifestylePoints : undefined;
}

async function completeRunningChallenge(
  db: Awaited<ReturnType<typeof getDb>>,
  sessionId: string,
  type: ChallengeType,
) {
  if (type === 'no_screen') {
    return completeScreenChallenge(db, sessionId, true);
  }
  if (type === 'sport') {
    const row = await challengeSessionRepo.getById(db, sessionId);
    const sec = row?.durationSec ?? 0;
    const minutes = Math.max(1, Math.ceil(sec / 60));
    return completeSportChallenge(db, sessionId, minutes);
  }
  return completeVapeChallenge(db, sessionId);
}

function formatRow(card: Pick<ChronoCard, 'kind' | 'startedAt' | 'format' | 'tickLabel'>, nowMs: number): string {
  if (card.kind === 'screen' && !card.startedAt) return 'Chrono disponible';
  if (!card.startedAt) return 'Chrono prêt';
  const e = safeElapsedSec(card.startedAt, nowMs);
  if (e.anomaly) return 'Horloge incohérente';
  if (e.sec <= 0) return '0:00';
  return card.format === 'alcohol' ? formatAlcoholDuration(e.sec) : formatVapeDuration(e.sec);
}

type Props = {
  showSectionTitle?: boolean;
  /** Signale si au moins un chrono ou palier est affiché (Lifestyle). */
  onHasVisibleContent?: (visible: boolean) => void;
};

export function CampChronoSummaries({ showSectionTitle = false, onHasVisibleContent }: Props) {
  const { width } = useWindowDimensions();
  const chronoSingleCol = width < 360;
  const styles = useThemedStyles((colors) => ({
    block: { marginTop: spacing.sm, marginBottom: spacing.xs },
    nocturnePair: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, alignItems: 'stretch' },
    title: { ...typography.subtitle, color: colors.ink, marginBottom: spacing.xs, fontSize: 16 },
    row: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
    card: {
      width: '100%',
      borderRadius: 10,
      borderWidth: 1,
      borderColor: colors.lineBright,
      backgroundColor: colors.card,
      paddingVertical: spacing.xs,
      paddingHorizontal: spacing.sm,
      flexDirection: 'row',
      flexWrap: 'wrap',
      alignItems: 'center',
      gap: spacing.xs,
    },
    cardMain: { flex: 1, minWidth: 120 },
    kicker: { ...typography.caption, color: colors.muted, fontSize: 10 },
    value: { ...typography.subtitle, color: colors.ink, fontWeight: '700', marginTop: 2, fontSize: 14 },
    actions: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs, marginTop: spacing.sm },
    msg: { ...typography.caption, color: colors.ember, marginTop: spacing.xs },
  }));

  const goals = useAppStore((s) => s.goals);
  const refresh = useAppStore((s) => s.refresh);
  const [cards, setCards] = useState<ChronoCard[]>([]);
  const [display, setDisplay] = useState<DisplayRow[]>([]);
  const [tickLive, setTickLive] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [msgs, setMsgs] = useState<Record<string, string>>({});
  const lock = useRef(false);

  const load = useCallback(async () => {
    const active = goals.filter((g) => g.status === 'active');
    const next: ChronoCard[] = [];
    const db = await getDb();

    const vapeAbst =
      LIFESTYLE_PRODUCT || active.some((g) => g.templateId === 'vape_sessions' && g.kind === 'abstinence');
    if (vapeAbst) {
      const dash = await getVapeTrackerDashboard(db);
      const claim = dash.claims.find((c) => c.stepsPending > 0);
      const pendingClaims = dash.claims.reduce((s, c) => s + c.stepsPending, 0);
      next.push({
        id: 'vape',
        label: 'Vape abstinence',
        category: 'vape',
        kind: 'vape',
        startedAt: dash.active?.startedAt ?? null,
        format: 'vape',
        tickLabel: '',
        pendingClaims,
        stepsPending: pendingClaims,
        claimedSteps: dash.activeClaimedSteps,
        targetDurationSec: null,
        claimSessionId: claim?.sessionId,
        activeSessionId: dash.active?.id,
      });
    }

    const pornAbst =
      LIFESTYLE_PRODUCT || active.some((g) => g.templateId === 'porn_abstinence' && g.kind === 'abstinence');
    if (pornAbst) {
      const dash = await getPornTrackerDashboard(db);
      const claim = dash.claims.find((c) => c.stepsPending > 0);
      const pendingClaims = dash.claims.reduce((s, c) => s + c.stepsPending, 0);
      next.push({
        id: 'porn',
        label: 'Sans pornographie',
        category: 'personnel',
        kind: 'porn',
        startedAt: dash.active?.startedAt ?? null,
        format: 'vape',
        tickLabel: '',
        pendingClaims,
        stepsPending: pendingClaims,
        claimedSteps: dash.activeClaimedSteps,
        targetDurationSec: null,
        claimSessionId: claim?.sessionId,
        activeSessionId: dash.active?.id,
      });
    }

    const alcoholGoal = LIFESTYLE_PRODUCT || active.some((g) => g.templateId === 'alcohol_limit');
    if (alcoholGoal) {
      const dash = await getAlcoholAbstinenceDashboard(db);
      const claim = dash.claims.find((c) => c.stepsPending > 0);
      const pendingClaims = dash.claims.reduce((s, c) => s + c.stepsPending, 0);
      next.push({
        id: 'alcohol',
        label: 'Abstinence alcool',
        category: 'alcool',
        kind: 'alcohol',
        startedAt: dash.active?.startedAt ?? null,
        format: 'alcohol',
        tickLabel: '',
        pendingClaims,
        stepsPending: pendingClaims,
        claimedSteps: dash.activeClaimedSteps,
        targetDurationSec: null,
        claimSessionId: claim?.sessionId,
        activeSessionId: dash.active?.id,
      });
    }

    const screenFree = LIFESTYLE_PRODUCT || active.some((g) => g.templateId === 'screen_free');
    if (screenFree) {
      const running = await challengeSessionRepo.getRunningByType(db, 'no_screen');
      next.push({
        id: 'screen',
        label: 'Sans écran',
        category: 'sans_ecran',
        kind: 'screen',
        startedAt: running?.startedUtc ?? null,
        format: 'vape',
        tickLabel: running ? '' : 'Chrono disponible',
        pendingClaims: 0,
        stepsPending: 0,
        claimedSteps: {},
        targetDurationSec: running?.targetDurationSec ?? 30 * 60,
        challengeSessionId: running?.id,
        challengeType: 'no_screen',
      });
    }

    const running = await challengeSessionRepo.listAllRunning(db);
    for (const cs of running) {
      if (cs.type === 'no_screen') continue;
      const label =
        cs.type === 'sport' && cs.sportActivityId === 'walking'
          ? 'Marche'
          : CHALLENGE_TYPE_LABELS[cs.type] ?? cs.type;
      const cat: HabitCategoryId =
        cs.type === 'sport' ? 'sport' : cs.type === 'no_porn' ? 'personnel' : 'vape';
      next.push({
        id: `cs:${cs.id}`,
        label,
        category: cat,
        kind: 'challenge',
        startedAt: cs.startedUtc,
        format: cs.type === 'no_vape' || cs.type === 'no_porn' ? 'vape' : 'alcohol',
        tickLabel: '',
        pendingClaims: 0,
        stepsPending: 0,
        claimedSteps: {},
        targetDurationSec: cs.targetDurationSec,
        challengeSessionId: cs.id,
        challengeType: cs.type,
      });
    }

    if (LIFESTYLE_PRODUCT) {
      const personal = await listCampPersonalChronos(db);
      for (const p of personal) {
        next.push({
          id: `pq:${p.instanceId}`,
          label: p.title,
          category: 'divers',
          kind: 'personal',
          startedAt: p.startedUtc,
          format: 'vape',
          tickLabel: '',
          pendingClaims: p.status === 'ready' ? 1 : 0,
          stepsPending: 0,
          claimedSteps: {},
          targetDurationSec: p.targetSec,
          personalInstanceId: p.instanceId,
        });
      }
    }

    setCards(next);
  }, [goals]);

  useFocusEffect(
    useCallback(() => {
      setTickLive(true);
      void load();
      return () => setTickLive(false);
    }, [load]),
  );

  useEffect(() => {
    const staticRows = cards.map((r) => enrichDisplayRow(r, Date.now()));
    if (!tickLive) {
      setDisplay(staticRows);
      return undefined;
    }
    const liveRows = cards.filter((r) => r.startedAt);
    if (liveRows.length === 0) {
      setDisplay(staticRows);
      return undefined;
    }
    const tick = () => {
      setDisplay(cards.map((r) => enrichDisplayRow(r, Date.now())));
    };
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [cards, tickLive]);

  const setMsg = (cardId: string, msg: string | null) => {
    setMsgs((m) => {
      const n = { ...m };
      if (!msg) delete n[cardId];
      else n[cardId] = msg;
      return n;
    });
  };

  const runAction = async (cardId: string, fn: () => Promise<string | null>) => {
    if (lock.current) return;
    lock.current = true;
    setBusyId(cardId);
    try {
      const msg = await fn();
      setMsg(cardId, msg);
      await load();
      await refresh();
    } catch (err) {
      setMsg(cardId, friendlyDbError(err));
    } finally {
      lock.current = false;
      setBusyId(null);
    }
  };

  const handleStart = (card: ChronoCard) =>
    runAction(card.id, async () => {
      const db = await getDb();
      if (card.kind === 'vape') {
        const r = await startVapeMainSession(db);
        return r.ok ? 'Chrono vape démarré.' : 'Impossible de démarrer (chrono existant ?).';
      }
      if (card.kind === 'porn') {
        const r = await startPornMainSession(db);
        return r.ok ? 'Chrono démarré.' : 'Impossible de démarrer.';
      }
      if (card.kind === 'alcohol') {
        const r = await startAlcoholAbstinenceSession(db);
        return r.ok ? 'Abstinence démarrée.' : 'Impossible de démarrer.';
      }
      if (card.kind === 'screen') {
        const r = await startChallengeSession(db, 'no_screen', 30 * 60);
        return r.ok ? 'Sans écran : chrono lancé.' : 'Un chrono sans écran tourne déjà.';
      }
      if (card.kind === 'personal' && card.personalInstanceId) {
        const r = await startPersonalQuestTimer(db, card.personalInstanceId);
        return r.ok ? r.message : r.message;
      }
      return 'Action non disponible.';
    });

  const handleTerminate = (card: ChronoCard) =>
    runAction(card.id, async () => {
      const db = await getDb();
      if (card.kind === 'vape') {
        const r = await closeVapeMainVoluntary(db);
        if (!r.ok) return 'Aucun chrono actif ou clôture refusée.';
        return `Session terminée (${formatVapeDuration(r.durationSec)}).`;
      }
      if (card.kind === 'porn') {
        const r = await closePornMainVoluntary(db);
        if (!r.ok) return 'Aucun chrono actif.';
        return `Session terminée (${formatVapeDuration(r.durationSec)}).`;
      }
      if (card.kind === 'alcohol') {
        const r = await closeAlcoholAbstinenceVoluntary(db);
        if (!r.ok) return 'Aucun chrono actif.';
        return `Session terminée.`;
      }
      if (card.kind === 'screen' && card.challengeSessionId) {
        const r = await completeScreenChallenge(db, card.challengeSessionId, true);
        return r.ok ? 'Session sans écran validée.' : 'Clôture impossible.';
      }
      if (card.kind === 'challenge' && card.challengeSessionId && card.challengeType) {
        const r = await completeRunningChallenge(db, card.challengeSessionId, card.challengeType);
        return r.ok ? 'Défi terminé.' : 'Clôture impossible.';
      }
      if (card.kind === 'personal' && card.personalInstanceId) {
        const r = await finishPersonalQuestTimer(db, card.personalInstanceId);
        return r.ok ? r.message : r.message;
      }
      return null;
    });

  const handleCancel = (card: ChronoCard) =>
    runAction(card.id, async () => {
      const db = await getDb();
      if (card.kind === 'vape' && card.activeSessionId) {
        const r = await voidVapeSession(db, card.activeSessionId);
        return r.ok ? 'Chrono annulé.' : 'Annulation refusée (paliers validés ?).';
      }
      if (card.kind === 'porn' && card.activeSessionId) {
        const r = await voidPornSession(db, card.activeSessionId);
        return r.ok ? 'Chrono annulé.' : 'Annulation refusée.';
      }
      if (card.kind === 'alcohol' && card.activeSessionId) {
        const r = await voidAlcoholAbstinenceSession(db, card.activeSessionId);
        return r.ok ? 'Chrono annulé.' : 'Annulation refusée.';
      }
      if (card.challengeSessionId) {
        const r = await interruptVapeChallenge(db, card.challengeSessionId);
        return r.ok ? 'Défi interrompu.' : 'Interruption impossible.';
      }
      return 'Rien à annuler.';
    });

  const handleClaim = (card: ChronoCard) =>
    runAction(card.id, async () => {
      if (!card.claimSessionId) return 'Aucun palier à récupérer.';
      const db = await getDb();
      if (card.kind === 'vape') {
        const r = await claimVapeRewards(db, { confirmed: true, sessionId: card.claimSessionId });
        if (r.ok) {
          notifyChronoGoldClaim('💨', 'Palier vape', LIFESTYLE_PRODUCT ? 0 : r.grantedGold, {
            detail: r.message,
            lifestylePoints: lifestylePointsFromClaim(r),
          });
          return r.message;
        }
        return 'Rien à récupérer pour cette période.';
      }
      if (card.kind === 'porn') {
        const r = await claimPornRewards(db, { confirmed: true, sessionId: card.claimSessionId });
        if (r.ok) {
          notifyChronoGoldClaim('🔒', 'Palier', LIFESTYLE_PRODUCT ? 0 : r.grantedGold, {
            detail: r.message,
          });
          return r.message;
        }
        return 'Rien à récupérer.';
      }
      if (card.kind === 'alcohol') {
        const r = await claimAlcoholAbstinenceRewards(db, { confirmed: true, sessionId: card.claimSessionId });
        if (r.ok) {
          notifyChronoGoldClaim('🍷', 'Palier abstinence', LIFESTYLE_PRODUCT ? 0 : r.grantedGold, {
            detail: r.message,
          });
          return r.message;
        }
        return 'Rien à récupérer.';
      }
      if (card.kind === 'personal' && card.personalInstanceId) {
        const r = await claimRenewableQuest(db, card.personalInstanceId);
        return r.ok ? r.message : r.message;
      }
      return null;
    });

  const visibleRows =
    LIFESTYLE_PRODUCT
      ? display.filter((r) => !!r.startedAt || r.pendingClaims > 0)
      : display;

  useEffect(() => {
    onHasVisibleContent?.(visibleRows.length > 0);
  }, [onHasVisibleContent, visibleRows.length]);

  if (visibleRows.length === 0) {
    return null;
  }

  return (
    <View style={styles.block} testID="camp-chronos-block">
      {showSectionTitle ? <Text style={styles.title}>Chronos actifs</Text> : null}
      <View style={LIFESTYLE_PRODUCT ? styles.nocturnePair : undefined}>
      {visibleRows.map((r, index) => {
        const busy = busyId === r.id;
        const active = !!r.startedAt;
        if (LIFESTYLE_PRODUCT) {
          return (
            <MasterpieceCampChronoCard
              key={r.id}
              testID={`camp-chrono-${r.id}`}
              label={r.label}
              category={r.category}
              tickLabel={r.tickLabel}
              timeFormat={r.format}
              active={active}
              pendingClaims={r.pendingClaims}
              projection={r.projection}
              busy={busy}
              msg={msgs[r.id] ?? null}
              enteringDelayMs={index * 40}
              cardStyle={
                LIFESTYLE_PRODUCT
                  ? chronoSingleCol
                    ? { width: '100%', marginBottom: 10 }
                    : { width: '48%', flexGrow: 1, minWidth: 148, maxWidth: '49%', marginBottom: 10 }
                  : undefined
              }
              onStart={() => void handleStart(r)}
              onTerminate={() => void handleTerminate(r)}
              onClaim={() => void handleClaim(r)}
              onCancel={() => void handleCancel(r)}
            />
          );
        }
        return (
          <View key={r.id} style={styles.card}>
            <View style={styles.cardMain}>
              <Text style={styles.kicker}>{r.label}</Text>
              <Text style={styles.value}>{r.tickLabel}</Text>
              {r.pendingClaims > 0 ? (
                <Body muted>
                  {r.pendingClaims} palier(s) à récupérer
                </Body>
              ) : null}
            </View>
            <View style={styles.actions}>
              {!active ? (
                <Button label="Démarrer" compact onPress={() => void handleStart(r)} disabled={busy} />
              ) : null}
              {active ? (
                <Button label="Terminer" compact onPress={() => void handleTerminate(r)} disabled={busy} />
              ) : null}
              {r.pendingClaims > 0 && r.claimSessionId ? (
                <Button label="Récupérer points" compact onPress={() => void handleClaim(r)} disabled={busy} />
              ) : null}
              {active ? (
                <Button label="Annuler" compact variant="ghost" onPress={() => void handleCancel(r)} disabled={busy} />
              ) : null}
            </View>
            {msgs[r.id] ? <Text style={styles.msg}>{msgs[r.id]}</Text> : null}
          </View>
        );
      })}
      </View>
    </View>
  );
}