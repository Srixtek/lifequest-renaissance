import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { Body, Button } from './ui';
import { colors, spacing, typography } from './theme';
import { CollapsibleSection } from './CollapsibleSection';
import { getDb } from '../data/db/client';
import {
  abandonWeeklyQuest,
  acceptWeeklyQuest,
  claimWeeklyQuest,
  getWeeklyQuestBlock,
  listWeeklyQuestHistory,
  replaceWeeklyQuest,
  type WeeklyCardState,
  type WeeklyHistoryEntry,
  type WeeklyQuestBlock,
  type WeeklyQuestCard,
} from '../domain/services/weeklyQuestService';
import { resolveWeeklyOpenRoute, weeklyActionLabel } from '../domain/services/weeklyQuestNavigation';
import { notifyRealActionReward } from '../domain/services/rewardNotificationBridge';
import type { DailyOpenRoute } from '../domain/services/dailyQuestNavigation';
import { formatQuestClaimResultMessage, formatWeeklyPayoutLine } from '../domain/services/questPayoutPreview';
import { LIFESTYLE_PRODUCT } from '../config/lifestyleProduct';
import { daysRemainingInclusive } from '../domain/rules/questDates';
import { friendlyDbError } from '../utils/dbErrors';
import {
  MasterpieceMissionCardShell,
  useMasterpieceMissionCardStyles,
} from './masterpiece/MasterpieceMissionCardShell';
import { useMasterpieceSemanticTokens } from './masterpiece/semanticTokens';

const BADGE: Record<WeeklyCardState, { label: string; color: string }> = {
  offered: { label: 'Disponible', color: colors.muted },
  active: { label: 'En cours', color: colors.ember },
  ready: { label: 'Prête', color: colors.gold },
  claimed: { label: 'Terminée', color: colors.success },
  failed: { label: 'Échue', color: colors.warn },
  abandoned: { label: 'Abandonnée', color: colors.warn },
  expired: { label: 'Expirée', color: colors.muted },
};

const OUTCOME_LABEL: Record<WeeklyHistoryEntry['outcome'], string> = {
  claimed: 'Réclamée',
  failed: 'Échue (incomplète), sans pénalité',
  abandoned: 'Abandonnée',
  replaced: 'Remplacée',
  expired: 'Expirée (non acceptée)',
  active: 'En cours',
  ready: 'Prête',
  offered: 'Proposée',
};

function WeeklyCard({
  card,
  today,
  busy,
  blocked,
  onAccept,
  onReplace,
  onClaim,
  onAbandon,
  onOpen,
}: {
  card: WeeklyQuestCard;
  today: string;
  busy: boolean;
  blocked: string | null;
  onAccept: () => void;
  onReplace: () => void;
  onClaim: () => void;
  onAbandon: () => void;
  onOpen: () => void;
}) {
  const mpStyles = useMasterpieceMissionCardStyles();
  const semantic = useMasterpieceSemanticTokens();
  const cardStyles = LIFESTYLE_PRODUCT ? mpStyles : styles;
  const t = card.template;
  const badge = BADGE[card.state];
  const badgeColor = LIFESTYLE_PRODUCT
    ? ({
        offered: semantic.text.secondary,
        active: semantic.accent.interactive,
        ready: semantic.accent.reward,
        claimed: semantic.feedback.success,
        failed: semantic.feedback.warning,
        abandoned: semantic.feedback.warning,
        expired: semantic.text.secondary,
      }[card.state] ?? semantic.text.secondary)
    : badge.color;
  const off = card.state === 'expired' || card.state === 'failed' || card.state === 'abandoned';
  const running = card.state === 'active' || card.state === 'ready';
  const pct = Math.round((card.done / card.steps) * 100);
  const daysLeft =
    card.state === 'offered' || running
      ? daysRemainingInclusive(today, card.weekEnd)
      : null;

  const body = (
    <>
      <View style={cardStyles.cardHead}>
        <Text style={cardStyles.cardTitle} numberOfLines={2}>
          {t.title}
        </Text>
        <View style={[cardStyles.badge, { borderColor: badgeColor }]}>
          <Text style={[cardStyles.badgeText, { color: badgeColor }]}>{badge.label}</Text>
        </View>
      </View>
      <Text style={cardStyles.meta} numberOfLines={1}>
        {card.categoryLabel}
        {daysLeft != null ? ` · ${daysLeft} jour${daysLeft > 1 ? 's' : ''} restant${daysLeft > 1 ? 's' : ''}` : ''}
      </Text>
      <Text style={cardStyles.instruction} numberOfLines={2}>
        {t.objective}
      </Text>

      {running || card.state === 'claimed' ? (
        <>
          <Text style={[cardStyles.progress, card.state !== 'active' && cardStyles.progressOk]}>
            {card.done}/{card.steps} étapes
          </Text>
          <View style={cardStyles.barTrack} accessibilityRole="progressbar" accessibilityLabel={`${card.done} sur ${card.steps}`}>
            <View style={[cardStyles.barFill, { width: `${pct}%` }]} />
          </View>
        </>
      ) : null}
      {card.state === 'active' && card.hint ? <Text style={cardStyles.small} numberOfLines={2}>{card.hint}</Text> : null}

      {card.state === 'claimed' ? (
        <Text style={cardStyles.reward}>
          {card.creditedGold && card.creditedGold > 0
            ? `+${card.creditedGold} ${LIFESTYLE_PRODUCT ? 'pts' : 'or'}`
            : LIFESTYLE_PRODUCT
              ? 'Terminée (plafond points atteint)'
              : 'Terminée (plafond or atteint)'}
        </Text>
      ) : card.state !== 'expired' && card.state !== 'failed' && card.state !== 'abandoned' ? (
        <Text style={cardStyles.reward}>{card.payout ? formatWeeklyPayoutLine(card.payout) : ''}</Text>
      ) : null}

      {card.state === 'offered' ? (
        <View style={cardStyles.actions}>
          <View style={cardStyles.actionMain}>
            <Button label="Accepter" onPress={onAccept} disabled={busy || blocked != null} compact />
          </View>
          {card.canReplace ? (
            <Button label="Changer" variant="secondary" compact onPress={onReplace} disabled={busy} />
          ) : null}
        </View>
      ) : null}
      {blocked && card.state === 'offered' ? <Text style={cardStyles.small}>{blocked}</Text> : null}
      {card.state === 'active' ? (
        <View style={cardStyles.actions}>
          <View style={cardStyles.actionMain}>
            <Button label={weeklyActionLabel(card)} variant="secondary" onPress={onOpen} disabled={busy} compact />
          </View>
          <Button label="Abandonner" variant="ghost" compact onPress={onAbandon} disabled={busy} />
        </View>
      ) : null}
      {card.state === 'ready' ? (
        <Button
          label={
            card.payout && card.payout.totalGold > 0
              ? `Réclamer · +${card.payout.totalGold} ${LIFESTYLE_PRODUCT ? 'pts' : 'or'}`
              : 'Terminer la mission'
          }
          onPress={onClaim}
          disabled={busy}
          compact
        />
      ) : null}
    </>
  );
  if (LIFESTYLE_PRODUCT) {
    return <MasterpieceMissionCardShell dimmed={off}>{body}</MasterpieceMissionCardShell>;
  }
  return <View style={[styles.card, off && styles.cardOff]}>{body}</View>;
}

export function WeeklyQuestsBlock({
  onOpenActivity,
  today,
}: {
  onOpenActivity: (route: DailyOpenRoute) => void;
  today: string;
}) {
  const [block, setBlock] = useState<WeeklyQuestBlock | null>(null);
  const [history, setHistory] = useState<WeeklyHistoryEntry[]>([]);
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);

  const reload = useCallback(async () => {
    try {
      const db = await getDb();
      setBlock(await getWeeklyQuestBlock(db));
      setHistory(await listWeeklyQuestHistory(db));
    } catch (err) {
      setMsg(friendlyDbError(err));
    }
  }, []);

  useFocusEffect(useCallback(() => { void reload(); }, [reload]));
  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => { if (s === 'active') void reload(); });
    return () => sub.remove();
  }, [reload]);

  const run = async (fn: () => Promise<string>) => {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    try {
      setMsg(await fn());
    } catch (err) {
      setMsg(friendlyDbError(err));
    } finally {
      try {
        await reload();
      } finally {
        lock.current = false;
        setBusy(false);
      }
    }
  };

  if (!block) {
    return <Text style={styles.loading}>Missions de la semaine…</Text>;
  }

  const blockedReason = block.weeklyAccepted
    ? 'Une mission de la semaine est déjà en cours.'
    : block.slotsFull
      ? 'Emplacements pleins : termine une quête acceptée.'
      : null;

  return (
    <View style={styles.block}>
      <Text style={styles.heading}>Missions de la semaine</Text>
      <Text style={styles.caption}>
        {daysRemainingInclusive(today, block.weekEnd)} jour
        {daysRemainingInclusive(today, block.weekEnd) > 1 ? 's' : ''} restant
        {daysRemainingInclusive(today, block.weekEnd) > 1 ? 's' : ''} cette semaine
      </Text>
      {msg ? <Text style={styles.msg}>{msg}</Text> : null}

      {block.cards.map((c) => (
        <WeeklyCard
          key={c.offerId}
          card={c}
          today={today}
          busy={busy}
          blocked={blockedReason}
          onAccept={() =>
            void run(async () => (await acceptWeeklyQuest(await getDb(), c.offerId)).message)
          }
          onReplace={() =>
            void run(async () => (await replaceWeeklyQuest(await getDb(), c.offerId)).message)
          }
          onClaim={() =>
            void run(async () => {
              if (!c.instanceId) return 'Mission introuvable.';
              const r = await claimWeeklyQuest(await getDb(), c.instanceId);
              if (!r.ok) return r.message;
              notifyRealActionReward({
                icon: '⚔️',
                actionLabel: c.template.title,
                questBonusGold: r.gold,
                realAction:
                  r.goldGross != null || r.debtSettled
                    ? {
                        baseGold: 0,
                        questBonusGold: r.gold,
                        bonusBreakdown: {
                          grossGold: r.goldGross ?? r.gold,
                          netGold: r.gold,
                          debtAbsorbed: r.debtSettled ?? 0,
                        },
                      }
                    : { baseGold: 0, questBonusGold: r.gold },
              });
              if (LIFESTYLE_PRODUCT) {
                return formatQuestClaimResultMessage(r.gold ?? 0, (r.gold ?? 0) <= 0);
              }
              return r.gold > 0
                ? `+${r.gold} or crédités. Solde : ${r.balance} or.`
                : `Terminée : 0 or (plafond). Solde : ${r.balance} or.`;
            })
          }
          onAbandon={() =>
            void run(async () => {
              if (!c.instanceId) return 'Mission introuvable.';
              return (await abandonWeeklyQuest(await getDb(), c.instanceId)).message;
            })
          }
          onOpen={() => onOpenActivity(resolveWeeklyOpenRoute(c))}
        />
      ))}

      <CollapsibleSection title="Infos semaine" hint="Règles et historique" defaultOpen={false}>
        <Body muted>Facultatif : une mission à la fois. Étapes comptées après acceptation.</Body>
        {block.replacementsRemaining > 0 ? (
          <Text style={styles.small}>Tu peux changer une offre non acceptée cette semaine.</Text>
        ) : (
          <Text style={styles.small}>Remplacement de la semaine déjà utilisé.</Text>
        )}
        {history.map((h) => (
          <View key={h.offerId} style={styles.histRow}>
            <Text style={styles.histTitle} numberOfLines={1}>
              {h.title} · {OUTCOME_LABEL[h.outcome]}
            </Text>
          </View>
        ))}
      </CollapsibleSection>
    </View>
  );
}

const styles = StyleSheet.create({
  block: { marginTop: spacing.md },
  heading: { ...typography.subtitle, color: colors.ink },
  caption: { ...typography.caption, color: colors.muted, marginTop: 2, marginBottom: spacing.xs },
  loading: { ...typography.caption, color: colors.muted, marginTop: spacing.sm },
  small: { ...typography.caption, color: colors.muted, marginTop: 4 },
  msg: { ...typography.body, color: colors.ember, marginTop: spacing.xs },
  card: {
    marginTop: spacing.xs,
    padding: spacing.sm,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.cardHighlight,
  },
  cardOff: { opacity: 0.55 },
  cardHead: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm },
  cardTitle: { ...typography.subtitle, color: colors.ink, flex: 1, minWidth: 0 },
  meta: { ...typography.caption, color: colors.muted, marginTop: 2 },
  badge: { borderWidth: 1, borderRadius: 8, paddingHorizontal: 8, paddingVertical: 4 },
  badgeText: { fontSize: 11, fontWeight: '600' },
  instruction: { ...typography.caption, color: colors.ink, marginTop: 4 },
  progress: { ...typography.caption, color: colors.muted, marginTop: 4 },
  progressOk: { color: colors.success, fontWeight: '600' },
  barTrack: { height: 6, borderRadius: 3, backgroundColor: colors.line, marginTop: 4, overflow: 'hidden' },
  barFill: { height: 6, backgroundColor: colors.gold },
  reward: { ...typography.caption, color: colors.gold, fontWeight: '700', marginTop: 4 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: spacing.xs, marginTop: spacing.sm },
  actionMain: { flex: 1, minWidth: 120 },
  histRow: { marginTop: spacing.xs },
  histTitle: { ...typography.caption, color: colors.ink },
});