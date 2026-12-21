import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, Text, View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { Body, Button } from './ui';
import { spacing, typography, useColors, useThemedStyles } from './theme';
import { CollapsibleSection } from './CollapsibleSection';
import { getDb } from '../data/db/client';
import {
  acceptDailyQuest,
  getDailyQuestBlock,
  listDailyQuestHistory,
  replaceDailyQuest,
  type DailyCardState,
  type DailyHistoryEntry,
  type DailyQuestBlock,
  type DailyQuestCard,
} from '../domain/services/dailyQuestService';
import { abandonRenewableQuest, claimRenewableQuest } from '../domain/services/renewableQuestService';
import { notifyRealActionReward } from '../domain/services/rewardNotificationBridge';
import { dailyActionLabel, resolveDailyOpenRoute, type DailyOpenRoute } from '../domain/services/dailyQuestNavigation';
import { formatDailyPayoutLine, formatQuestClaimResultMessage } from '../domain/services/questPayoutPreview';
import { LIFESTYLE_PRODUCT } from '../config/lifestyleProduct';
import { friendlyDbError } from '../utils/dbErrors';
import {
  MasterpieceMissionCardShell,
  useMasterpieceMissionCardStyles,
} from './masterpiece/MasterpieceMissionCardShell';
import { useMasterpieceSemanticTokens } from './masterpiece/semanticTokens';
import { MasterpieceProgressStrip } from './masterpiece/atelier/MasterpieceProgressStrip';
import {
  MasterpieceMissionCompactRow,
  MasterpieceMissionListGroup,
  sortDailyCardsForCompactGroup,
} from './masterpiece/MasterpieceMissionListGroup';
import { useThemeStore } from '../state/themeStore';

export type { DailyCategoryTarget, DailyOpenRoute } from '../domain/services/dailyQuestNavigation';
export { resolveDailyOpenRoute } from '../domain/services/dailyQuestNavigation';

const badgeTone = (c: ReturnType<typeof useColors>): Record<DailyCardState, { label: string; color: string }> => ({
  offered: { label: 'Disponible', color: c.muted },
  active: { label: 'En cours', color: c.ember },
  ready: { label: 'Prête', color: c.gold },
  claimed: { label: 'Terminée', color: c.success },
  failed: { label: 'Abandonnée', color: c.warn },
  expired: { label: 'Expirée', color: c.muted },
});

const OUTCOME_LABEL: Record<DailyHistoryEntry['outcome'], string> = {
  claimed: 'Réclamée',
  failed: 'Abandonnée / échouée',
  replaced: 'Remplacée',
  expired: 'Expirée (non acceptée)',
  active: 'En cours',
  ready: 'Prête',
  offered: 'Proposée',
};

function MissionCard({
  card,
  busy,
  slotsFull,
  onAccept,
  onReplace,
  onClaim,
  onAbandon,
  onOpen,
}: {
  card: DailyQuestCard;
  busy: boolean;
  slotsFull: boolean;
  onAccept: () => void;
  onReplace: () => void;
  onClaim: () => void;
  onAbandon: () => void;
  onOpen: () => void;
}) {
  const palette = useColors();
  const legacyStyles = useCardStyles();
  const mpStyles = useMasterpieceMissionCardStyles();
  const semantic = useMasterpieceSemanticTokens();
  const styles = LIFESTYLE_PRODUCT ? mpStyles : legacyStyles;
  const t = card.template;
  if (!t?.title?.trim()) {
    return null;
  }
  const badge = badgeTone(palette)[card.state];
  const badgeColor = LIFESTYLE_PRODUCT
    ? ({
        offered: semantic.text.secondary,
        active: semantic.accent.interactive,
        ready: semantic.accent.reward,
        claimed: semantic.feedback.success,
        failed: semantic.feedback.warning,
        expired: semantic.text.secondary,
      }[card.state] ?? semantic.text.secondary)
    : badge.color;
  const off = card.state === 'expired' || card.state === 'failed';
  const body = (
    <>
      <View style={styles.cardHead}>
        <Text style={styles.cardTitle} numberOfLines={2} testID={`daily-mission-title-${card.offerId}`}>
          {t.title}
        </Text>
        <View style={[styles.badge, { borderColor: badgeColor }]}>
          <Text style={[styles.badgeText, { color: badgeColor }]}>{badge.label}</Text>
        </View>
      </View>
      <Text style={styles.instruction} numberOfLines={2}>
        {card.instruction}
      </Text>

      {card.state === 'active' || card.state === 'ready' ? (
        <Text style={[styles.progress, card.state === 'ready' && styles.progressOk]} numberOfLines={1}>
          {card.progress?.label ?? 'Pas encore commencée'}
        </Text>
      ) : null}
      {card.state !== 'expired' && card.state !== 'failed' ? (
        <Text style={styles.reward}>
          {card.state === 'claimed'
            ? card.creditedGold && card.creditedGold > 0
              ? `+${card.creditedGold} ${LIFESTYLE_PRODUCT ? 'pts' : 'or'}`
              : LIFESTYLE_PRODUCT
                ? 'Terminée (plafond points atteint)'
                : 'Terminée (plafond or atteint)'
            : card.payout
              ? formatDailyPayoutLine(card.payout)
              : ''}
        </Text>
      ) : null}

      {card.state === 'offered' ? (
        <View style={styles.actions}>
          <View style={styles.actionMain}>
            <Button label="Accepter" onPress={onAccept} disabled={busy || slotsFull} compact />
          </View>
          {card.canReplace ? (
            <Button label="Changer" variant="secondary" compact onPress={onReplace} disabled={busy} />
          ) : null}
        </View>
      ) : null}
      {card.state === 'active' ? (
        <View style={styles.actions}>
          <View style={styles.actionMain}>
            <Button label={dailyActionLabel(card)} variant="secondary" onPress={onOpen} disabled={busy} compact />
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
  return <View style={[legacyStyles.card, off && legacyStyles.cardOff]}>{body}</View>;
}

function useCardStyles() {
  return useThemedStyles((colors) => ({
    card: {
      marginTop: spacing.xs,
      padding: spacing.sm,
      borderRadius: 10,
      borderWidth: 1,
      borderColor: colors.line,
      backgroundColor: colors.cardHighlight,
    },
    cardOff: { opacity: 0.55 },
    cardHead: { flexDirection: 'row' as const, alignItems: 'flex-start' as const, gap: spacing.sm },
    cardTitle: { ...typography.subtitle, color: colors.ink, flex: 1, minWidth: 0 },
    badge: { borderWidth: 1, borderRadius: 8, paddingHorizontal: 8, paddingVertical: 4 },
    badgeText: { fontSize: 11, fontWeight: '600' as const },
    instruction: { ...typography.caption, color: colors.ink, marginTop: 4 },
    progress: { ...typography.caption, color: colors.muted, marginTop: 4 },
    progressOk: { color: colors.success, fontWeight: '600' as const },
    reward: { ...typography.caption, color: colors.gold, fontWeight: '700' as const, marginTop: 4 },
    actions: { flexDirection: 'row' as const, flexWrap: 'wrap' as const, alignItems: 'center' as const, gap: spacing.xs, marginTop: spacing.sm },
    actionMain: { flex: 1, minWidth: 120 },
  }));
}

function useBlockStyles() {
  const semantic = useMasterpieceSemanticTokens();
  return useThemedStyles((colors) => {
    const ink = LIFESTYLE_PRODUCT ? semantic.text.primary : colors.ink;
    const muted = LIFESTYLE_PRODUCT ? semantic.text.secondary : colors.muted;
    const accent = LIFESTYLE_PRODUCT ? semantic.accent.interactive : colors.ember;
    return {
      block: { marginTop: spacing.sm },
      heading: { ...typography.subtitle, color: ink },
      caption: { ...typography.caption, color: muted, marginTop: 2, marginBottom: spacing.xs },
      loading: { ...typography.caption, color: muted, marginTop: spacing.sm },
      small: { ...typography.caption, color: muted, marginTop: 4 },
      msg: { ...typography.body, color: accent, marginTop: spacing.xs },
      histRow: { marginTop: spacing.xs },
      histTitle: { ...typography.caption, color: ink },
    };
  });
}

export type DailyQuestsBlockVariant = 'default' | 'compact';

export function DailyQuestsBlock({
  onOpenActivity,
  variant = 'default',
}: {
  onOpenActivity: (route: DailyOpenRoute) => void;
  variant?: DailyQuestsBlockVariant;
}) {
  const compact = LIFESTYLE_PRODUCT && variant === 'compact';
  const styles = useBlockStyles();
  const themeId = useThemeStore((s) => s.themeId);
  const [block, setBlock] = useState<DailyQuestBlock | null>(null);
  const [history, setHistory] = useState<DailyHistoryEntry[]>([]);
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const lock = useRef(false);
  const reloadInFlight = useRef<Promise<void> | null>(null);

  const reload = useCallback(async () => {
    if (reloadInFlight.current) {
      await reloadInFlight.current;
      return;
    }
    const runReload = async () => {
      try {
        setLoading(true);
        setLoadError(null);
        let lastErr: unknown;
        for (let attempt = 0; attempt < 8; attempt++) {
          try {
            const db = await getDb();
            const blockPromise = getDailyQuestBlock(db);
            const timed = new Promise<Awaited<typeof blockPromise>>((resolve, reject) => {
              const t = setTimeout(() => reject(new Error('database timeout')), 28_000);
              blockPromise.then(
                (v) => {
                  clearTimeout(t);
                  resolve(v);
                },
                (e) => {
                  clearTimeout(t);
                  reject(e);
                },
              );
            });
            setBlock(await timed);
            setMsg(null);
            void listDailyQuestHistory(db)
              .then(setHistory)
              .catch(() => setHistory([]));
            return;
          } catch (err) {
            lastErr = err;
            const raw = err instanceof Error ? err.message : String(err);
            if (attempt < 7 && /locked|busy|not open|interrupt|timeout/i.test(raw)) {
              await new Promise((r) => setTimeout(r, 220 * (attempt + 1)));
              continue;
            }
            break;
          }
        }
        const friendly = friendlyDbError(lastErr);
        setLoadError(friendly);
        setMsg(friendly);
      } finally {
        setLoading(false);
      }
    };
    reloadInFlight.current = runReload();
    try {
      await reloadInFlight.current;
    } finally {
      reloadInFlight.current = null;
    }
  }, []);

  useFocusEffect(useCallback(() => { void reload(); }, [reload]));
  useEffect(() => {
    void reload();
  }, [themeId, reload]);
  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => { if (s === 'active') void reload(); });
    return () => sub.remove();
  }, [reload]);

  const renderableCards = block?.cards.filter((c) => c.template?.title?.trim()) ?? [];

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

  if (loading && !block) {
    return (
      <Text style={styles.loading} testID="daily-missions-loading">
        Chargement des missions…
      </Text>
    );
  }

  if (loadError && !block) {
    return (
      <View style={styles.block}>
        <Text style={styles.heading}>Missions du jour</Text>
        <Text style={styles.msg}>{loadError}</Text>
        <Button
          label="Réessayer"
          variant="secondary"
          compact
          disabled={loading}
          testID="daily-missions-retry"
          onPress={() => {
            setLoading(true);
            void reload();
          }}
        />
      </View>
    );
  }

  if (!block) {
    return (
      <Text style={styles.loading} testID="daily-missions-unavailable">
        Missions indisponibles pour l&apos;instant.
      </Text>
    );
  }

  const accept = (c: DailyQuestCard) =>
    run(async () => {
      const db = await getDb();
      return (await acceptDailyQuest(db, c.offerId)).message;
    });
  const replace = (c: DailyQuestCard) =>
    run(async () => {
      const db = await getDb();
      return (await replaceDailyQuest(db, c.offerId)).message;
    });
  const claim = (c: DailyQuestCard) =>
    run(async () => {
      if (!c.instanceId) return 'Mission introuvable.';
      const db = await getDb();
      const r = await claimRenewableQuest(db, c.instanceId);
      if (!r.ok) return r.message;
      const credited = r.gold ?? 0;
      const debt = r.debtSettled ?? 0;
      const gross = r.grossGold ?? credited + debt;
      notifyRealActionReward({
        icon: '⚔️',
        actionLabel: c.template.title,
        questBonusGold: credited,
        realAction:
          debt > 0
            ? {
                baseGold: credited,
                baseBreakdown: { grossGold: gross, netGold: credited, debtAbsorbed: debt },
              }
            : undefined,
      });
      if (LIFESTYLE_PRODUCT) {
        return formatQuestClaimResultMessage(credited, credited <= 0);
      }
      const debtHint = debt > 0 ? ` (${debt} or absorbé pour la dette)` : '';
      return credited > 0
        ? `+${credited} or crédités${debtHint}. Solde : ${r.balance ?? '—'} or.`
        : debt > 0
          ? `Terminée : 0 or crédité${debtHint}. Solde : ${r.balance ?? '—'} or.`
          : `Terminée : 0 or (plafond du jour). Solde : ${r.balance ?? '—'} or.`;
    });
  const abandon = (c: DailyQuestCard) =>
    run(async () => {
      if (!c.instanceId) return 'Mission introuvable.';
      const db = await getDb();
      return (await abandonRenewableQuest(db, c.instanceId)).message;
    });

  const compactSorted = compact ? sortDailyCardsForCompactGroup(renderableCards) : [];
  const terminées = compact
    ? renderableCards.filter((c) => c.state === 'claimed').length
    : 0;
  const compactDenom = compact
    ? renderableCards.filter((c) => !['expired', 'failed'].includes(c.state)).length
    : 0;

  return (
    <View style={styles.block} testID="daily-missions-block">
      {!compact ? <Text style={styles.heading}>Missions du jour</Text> : null}
      {compact ? (
        <Text style={styles.caption}>
          <Text style={{ color: styles.caption.color, fontWeight: '600' }}>
            {terminées} / {compactDenom || renderableCards.length} terminées
          </Text>
          {' · '}
          encore {block.dailyGoldRemaining} pts aujourd&apos;hui
        </Text>
      ) : (
        <Text style={styles.caption}>
          {block.acceptedCount}/{block.maxAccepted} acceptées · encore{' '}
          {block.dailyGoldRemaining} {LIFESTYLE_PRODUCT ? 'pts' : 'or'} aujourd&apos;hui
        </Text>
      )}
      {LIFESTYLE_PRODUCT && !compact ? (
        <MasterpieceProgressStrip
          progress={block.maxAccepted > 0 ? block.acceptedCount / block.maxAccepted : 0}
          testID="daily-missions-accept-progress"
        />
      ) : null}
      {msg ? <Text style={styles.msg}>{msg}</Text> : null}

      {renderableCards.length === 0 ? (
        <Body muted>Aucune mission proposée aujourd&apos;hui — reviens demain ou vérifie tes habitudes actives.</Body>
      ) : null}

      {compact && compactSorted.length > 0 ? (
        <MasterpieceMissionListGroup>
          {compactSorted.map((c, index) => (
            <MasterpieceMissionCompactRow
              key={c.offerId}
              card={c}
              busy={busy}
              slotsFull={block.slotsFull}
              showDivider={index > 0}
              onAccept={() => void accept(c)}
              onReplace={() => void replace(c)}
              onClaim={() => void claim(c)}
              onAbandon={() => void abandon(c)}
              onOpen={() => onOpenActivity(resolveDailyOpenRoute(c))}
            />
          ))}
        </MasterpieceMissionListGroup>
      ) : null}

      {!compact && renderableCards.some((c) => c.state === 'ready') ? (
        <>
          <Text style={[styles.heading, { fontSize: 14, marginTop: spacing.sm }]}>À réclamer</Text>
          {renderableCards
            .filter((c) => c.state === 'ready')
            .map((c) => (
              <MissionCard
                key={c.offerId}
                card={c}
                busy={busy}
                slotsFull={block.slotsFull}
                onAccept={() => void accept(c)}
                onReplace={() => void replace(c)}
                onClaim={() => void claim(c)}
                onAbandon={() => void abandon(c)}
                onOpen={() => onOpenActivity(resolveDailyOpenRoute(c))}
              />
            ))}
        </>
      ) : null}
      {!compact && renderableCards.some((c) => c.state === 'active') ? (
        <>
          <Text style={[styles.heading, { fontSize: 14, marginTop: spacing.sm }]}>En cours</Text>
          {renderableCards
            .filter((c) => c.state === 'active')
            .map((c) => (
              <MissionCard
                key={c.offerId}
                card={c}
                busy={busy}
                slotsFull={block.slotsFull}
                onAccept={() => void accept(c)}
                onReplace={() => void replace(c)}
                onClaim={() => void claim(c)}
                onAbandon={() => void abandon(c)}
                onOpen={() => onOpenActivity(resolveDailyOpenRoute(c))}
              />
            ))}
        </>
      ) : null}
      {!compact && renderableCards.some((c) => c.state === 'offered') ? (
        <>
          <Text style={[styles.heading, { fontSize: 14, marginTop: spacing.sm }]}>Disponibles</Text>
          {renderableCards
            .filter((c) => c.state === 'offered')
            .map((c) => (
              <MissionCard
                key={c.offerId}
                card={c}
                busy={busy}
                slotsFull={block.slotsFull}
                onAccept={() => void accept(c)}
                onReplace={() => void replace(c)}
                onClaim={() => void claim(c)}
                onAbandon={() => void abandon(c)}
                onOpen={() => onOpenActivity(resolveDailyOpenRoute(c))}
              />
            ))}
        </>
      ) : null}
      {!compact
        ? renderableCards
            .filter((c) => !['ready', 'active', 'offered'].includes(c.state))
            .map((c) => (
          <MissionCard
            key={c.offerId}
            card={c}
            busy={busy}
            slotsFull={block.slotsFull}
            onAccept={() => void accept(c)}
            onReplace={() => void replace(c)}
            onClaim={() => void claim(c)}
            onAbandon={() => void abandon(c)}
            onOpen={() => onOpenActivity(resolveDailyOpenRoute(c))}
          />
            ))
        : null}

      <CollapsibleSection title="Infos missions du jour" hint="Règles et historique" defaultOpen={false}>
        <Body muted>
          Facultatif : accepte avant l&apos;action. Aucune pénalité si tu passes. Remplacement : une fois par jour.
        </Body>
        {block.replacementsRemaining > 0 ? (
          <Text style={styles.small}>Tu peux changer une mission non acceptée aujourd&apos;hui.</Text>
        ) : (
          <Text style={styles.small}>Remplacement du jour déjà utilisé.</Text>
        )}
        {history.length === 0 ? <Body muted>Aucun historique récent.</Body> : null}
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
