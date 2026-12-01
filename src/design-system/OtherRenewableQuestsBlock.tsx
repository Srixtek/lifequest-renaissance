import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { Body } from './ui';
import { colors, spacing, typography } from './theme';
import { CollapsibleSection } from './CollapsibleSection';
import { QuestBoardCard } from './QuestBoardCard';
import { RenewableQuestCard } from './RenewableQuestCard';
import { EmptyState } from './QuestCard';
import { getDb } from '../data/db/client';
import { friendlyDbError } from '../utils/dbErrors';
import { notifyChronoGoldClaim } from '../domain/services/rewardNotificationBridge';
import {
  abandonQuest,
  acceptQuest,
  claimQuest,
  getQuestBoard,
  type QuestBoard,
  type QuestBoardEntry,
} from '../domain/services/questService';
import {
  abandonRenewableQuest,
  acceptRenewableQuest,
  claimRenewableQuest,
  failRenewableTimer,
  getRenewableQuestBoard,
  partialStopRenewableTimer,
  refreshRenewableState,
  startRenewableTimer,
  succeedRenewableTimer,
  type RenewableBoardEntry,
  type RenewableQuestBoard,
} from '../domain/services/renewableQuestService';
import {
  filterLegendQuestEntries,
  filterOtherRenewableEntries,
} from '../domain/services/otherRenewableQuestFilter';
import { useAppStore } from '../state/appStore';

export function OtherRenewableQuestsBlock({
  highlightInstanceId,
  sectionOpen,
  onSectionOpenChange,
  onHighlightLayout,
  onHighlightConsumed,
}: {
  highlightInstanceId?: string | null;
  sectionOpen?: boolean;
  onSectionOpenChange?: (open: boolean) => void;
  onHighlightLayout?: (contentOffsetY: number) => void;
  onHighlightConsumed?: () => void;
}) {
  const refresh = useAppStore((s) => s.refresh);
  const [renewableBoard, setRenewableBoard] = useState<RenewableQuestBoard | null>(null);
  const [legendBoard, setLegendBoard] = useState<QuestBoard | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [winFlashId, setWinFlashId] = useState<string | null>(null);
  const lock = useRef(false);
  const scrolledToHighlight = useRef(false);
  const sectionHeadHeight = useRef(56);

  const reload = useCallback(async () => {
    try {
      const db = await getDb();
      setRenewableBoard(await getRenewableQuestBoard(db));
      setLegendBoard(await getQuestBoard(db));
    } catch (err) {
      setMsg(friendlyDbError(err));
    }
  }, []);

  useFocusEffect(useCallback(() => { void reload(); }, [reload]));
  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => { if (s === 'active') void reload(); });
    return () => sub.remove();
  }, [reload]);

  useEffect(() => {
    scrolledToHighlight.current = false;
  }, [highlightInstanceId]);

  const runRenewable = async (
    instanceId: string,
    action: (db: Awaited<ReturnType<typeof getDb>>) => Promise<{
      message: string;
      ok?: boolean;
      gold?: number;
      grossGold?: number;
      debtSettled?: number;
    }>,
    flashWin?: boolean,
  ) => {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    try {
      const db = await getDb();
      await refreshRenewableState(db, instanceId);
      const r = await action(db);
      setMsg(r.message);
      if (r.ok) {
        const net = r.gold ?? 0;
        const debt = r.debtSettled ?? 0;
        if (net > 0 || debt > 0) {
          notifyChronoGoldClaim('⚔️', 'Quête accomplie', net, {
            grossGold: r.grossGold ?? net + debt,
            debtAbsorbed: debt > 0 ? debt : undefined,
          });
        }
      }
      if (flashWin && r.ok === true) {
        setWinFlashId(instanceId);
        setTimeout(() => setWinFlashId(null), 1800);
      }
    } catch (err) {
      setMsg(friendlyDbError(err));
    } finally {
      try {
        await refresh();
        await reload();
      } finally {
        lock.current = false;
        setBusy(false);
        onHighlightConsumed?.();
      }
    }
  };

  const runLegend = async (action: (db: Awaited<ReturnType<typeof getDb>>) => Promise<{ message: string }>) => {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    try {
      const db = await getDb();
      const r = await action(db);
      setMsg(r.message);
    } catch (err) {
      setMsg(friendlyDbError(err));
    } finally {
      try {
        await refresh();
        await reload();
      } finally {
        lock.current = false;
        setBusy(false);
      }
    }
  };

  const sectionBody =
    !renewableBoard || !legendBoard ? (
      <Body muted>Chargement…</Body>
    ) : (
      <SectionContent
        renewableBoard={renewableBoard}
        legendBoard={legendBoard}
        msg={msg}
        busy={busy}
        winFlashId={winFlashId}
        highlightInstanceId={highlightInstanceId}
        scrolledToHighlight={scrolledToHighlight}
        sectionHeadHeight={sectionHeadHeight}
        onHighlightLayout={onHighlightLayout}
        runRenewable={runRenewable}
        runLegend={runLegend}
      />
    );

  return (
    <CollapsibleSection
      title="Autres quêtes"
      hint="Respiration, chronos, légendes…"
      open={sectionOpen}
      onOpenChange={onSectionOpenChange}
      onHeadLayout={(h) => {
        sectionHeadHeight.current = h;
      }}
    >
      {sectionBody}
    </CollapsibleSection>
  );
}

function SectionContent({
  renewableBoard,
  legendBoard,
  msg,
  busy,
  winFlashId,
  highlightInstanceId,
  scrolledToHighlight,
  sectionHeadHeight,
  onHighlightLayout,
  runRenewable,
  runLegend,
}: {
  renewableBoard: RenewableQuestBoard;
  legendBoard: QuestBoard;
  msg: string | null;
  busy: boolean;
  winFlashId: string | null;
  highlightInstanceId?: string | null;
  scrolledToHighlight: React.MutableRefObject<boolean>;
  sectionHeadHeight: React.MutableRefObject<number>;
  onHighlightLayout?: (contentOffsetY: number) => void;
  runRenewable: (
    instanceId: string,
    action: (db: Awaited<ReturnType<typeof getDb>>) => Promise<{
      message: string;
      ok?: boolean;
      gold?: number;
      grossGold?: number;
      debtSettled?: number;
    }>,
    flashWin?: boolean,
  ) => Promise<void>;
  runLegend: (action: (db: Awaited<ReturnType<typeof getDb>>) => Promise<{ message: string }>) => Promise<void>;
}) {
  const renewableVisible = filterOtherRenewableEntries(renewableBoard.entries);
  const inProgress = renewableVisible.filter((e) => e.state === 'ready' || e.state === 'active');
  const offers = renewableVisible.filter((e) => e.state === 'offered');
  const renewFull = renewableBoard.acceptedCount >= renewableBoard.maxAccepted;
  const legendVisible = filterLegendQuestEntries(legendBoard.entries);
  const legendFull = legendBoard.acceptedCount >= legendBoard.maxAccepted;
  const hasContent = renewableVisible.length > 0 || legendVisible.length > 0;

  const renderRenewable = (entries: RenewableBoardEntry[]) =>
    entries.map((e) => (
      <RenewableQuestCard
        key={e.instanceId}
        entry={e}
        busy={busy}
        winFlash={winFlashId === e.instanceId}
        highlighted={highlightInstanceId === e.instanceId}
        onHighlightLayout={
          highlightInstanceId === e.instanceId
            ? (y) => {
                if (scrolledToHighlight.current) return;
                scrolledToHighlight.current = true;
                requestAnimationFrame(() => {
                  onHighlightLayout?.(sectionHeadHeight.current + y);
                });
              }
            : undefined
        }
        acceptDisabledReason={
          renewFull ? `Carnet plein (${renewableBoard.maxAccepted}).` : null
        }
        onAccept={() => runRenewable(e.instanceId, (db) => acceptRenewableQuest(db, e.instanceId))}
        onClaim={() => runRenewable(e.instanceId, (db) => claimRenewableQuest(db, e.instanceId), true)}
        onAbandon={() => runRenewable(e.instanceId, (db) => abandonRenewableQuest(db, e.instanceId))}
        onStartTimer={() => runRenewable(e.instanceId, (db) => startRenewableTimer(db, e.instanceId))}
        onFailTimer={() => runRenewable(e.instanceId, (db) => failRenewableTimer(db, e.instanceId))}
        onSucceedTimer={() => runRenewable(e.instanceId, (db) => succeedRenewableTimer(db, e.instanceId), true)}
        onPartialStop={() => runRenewable(e.instanceId, (db) => partialStopRenewableTimer(db, e.instanceId))}
      />
    ));

  const renderLegend = (entries: QuestBoardEntry[]) =>
    entries.map((e) => (
      <QuestBoardCard
        key={e.def.id}
        entry={e}
        busy={busy}
        acceptDisabledReason={
          legendFull ? `Carnet plein (${legendBoard.maxAccepted}). Termine ou abandonne une quête.` : null
        }
        onAccept={() => runLegend((db) => acceptQuest(db, e.def.id))}
        onClaim={() => runLegend((db) => claimQuest(db, e.def.id))}
        onAbandon={() => runLegend((db) => abandonQuest(db, e.def.id))}
      />
    ));

  return (
    <>
      {msg ? <Text style={styles.msg}>{msg}</Text> : null}

      {!hasContent ? (
        <EmptyState title="Aucune autre quête" hint="Les missions du jour sont au-dessus." />
      ) : null}

      {inProgress.length > 0 ? (
        <>
          <Text style={styles.section}>En cours</Text>
          {renderRenewable(inProgress)}
        </>
      ) : null}

      {offers.length > 0 ? (
        <>
          <Text style={styles.section}>Disponibles</Text>
          {renderRenewable(offers)}
        </>
      ) : null}

      {legendVisible.length > 0 ? (
        <>
          <Text style={styles.section}>Légendes</Text>
          {renderLegend(legendVisible)}
        </>
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({
  msg: { ...typography.body, color: colors.ember, marginBottom: spacing.sm },
  section: { ...typography.label, color: colors.gold, marginTop: spacing.sm, marginBottom: spacing.xs },
});