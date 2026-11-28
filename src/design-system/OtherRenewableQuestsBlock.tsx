import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { Body } from './ui';
import { colors, spacing, typography } from './theme';
import { FantasyPanel } from './FantasyPanel';
import { CollapsibleSection } from './CollapsibleSection';
import { QuestBoardCard } from './QuestBoardCard';
import { RenewableQuestCard } from './RenewableQuestCard';
import { EmptyState } from './QuestCard';
import { getDb } from '../data/db/client';
import { friendlyDbError } from '../utils/dbErrors';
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
  defaultOpen,
  onHighlightConsumed,
}: {
  highlightInstanceId?: string | null;
  defaultOpen?: boolean;
  onHighlightConsumed?: () => void;
}) {
  const refresh = useAppStore((s) => s.refresh);
  const [renewableBoard, setRenewableBoard] = useState<RenewableQuestBoard | null>(null);
  const [legendBoard, setLegendBoard] = useState<QuestBoard | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [winFlashId, setWinFlashId] = useState<string | null>(null);
  const lock = useRef(false);
  const sectionKey = highlightInstanceId ?? 'other-quests';
  const sectionDefaultOpen = !!highlightInstanceId || (defaultOpen ?? false);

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

  const runRenewable = async (
    instanceId: string,
    action: (db: Awaited<ReturnType<typeof getDb>>) => Promise<{ message: string; ok?: boolean }>,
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

  if (!renewableBoard || !legendBoard) {
    return (
      <CollapsibleSection
        key={sectionKey}
        title="Autres quêtes"
        hint="Renouvelables et légendes (hors missions du jour)"
        defaultOpen={sectionDefaultOpen}
      >
        <Body muted>Chargement…</Body>
      </CollapsibleSection>
    );
  }

  const renewableVisible = filterOtherRenewableEntries(renewableBoard.entries);
  const inProgress = renewableVisible.filter((e) => e.state === 'ready' || e.state === 'active');
  const offers = renewableVisible.filter((e) => e.state === 'offered');
  const renewFull = renewableBoard.acceptedCount >= renewableBoard.maxAccepted;
  const legendVisible = filterLegendQuestEntries(legendBoard.entries);
  const legendFull = legendBoard.acceptedCount >= legendBoard.maxAccepted;

  const renderRenewable = (entries: RenewableBoardEntry[]) =>
    entries.map((e) => (
      <RenewableQuestCard
        key={e.instanceId}
        entry={e}
        busy={busy}
        winFlash={winFlashId === e.instanceId}
        highlighted={highlightInstanceId === e.instanceId}
        acceptDisabledReason={
          renewFull ? `Carnet renouvelable plein (${renewableBoard.maxAccepted}).` : null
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

  const hasContent = renewableVisible.length > 0 || legendVisible.length > 0;

  return (
    <CollapsibleSection
      key={sectionKey}
      title="Autres quêtes"
      hint="Renouvelables (respiration, chrono, vape…) — pas les missions du jour"
      defaultOpen={sectionDefaultOpen}
    >
      <FantasyPanel accent>
        <Text style={styles.meta}>
          {renewableBoard.acceptedCount}/{renewableBoard.maxAccepted} acceptées · or quêtes aujourd&apos;hui :{' '}
          {renewableBoard.dailyGoldRemaining} restants · solde {renewableBoard.goldBalance} or
        </Text>
        {msg ? <Text style={styles.msg}>{msg}</Text> : null}
      </FantasyPanel>

      {!hasContent ? (
        <EmptyState title="Aucune autre quête pour l'instant" hint="Reviens plus tard ou termine tes missions du jour." />
      ) : null}

      {inProgress.length > 0 ? (
        <>
          <Text style={styles.section}>En cours / prêtes</Text>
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
          <Text style={styles.section}>Légendes (uniques)</Text>
          {renderLegend(legendVisible)}
        </>
      ) : null}
    </CollapsibleSection>
  );
}

const styles = StyleSheet.create({
  meta: { ...typography.caption, color: colors.muted },
  msg: { ...typography.body, color: colors.ember, marginTop: spacing.sm },
  section: { ...typography.label, color: colors.gold, marginTop: spacing.md, marginBottom: spacing.xs },
});