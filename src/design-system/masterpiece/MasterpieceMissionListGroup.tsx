import type { ReactNode } from 'react';
import { Text, View, useWindowDimensions } from 'react-native';
import type { HabitCategoryId } from '../../domain/models/types';
import type { DailyQuestCard } from '../../domain/services/dailyQuestService';
import { dailyActionLabel, resolveDailyOpenRoute } from '../../domain/services/dailyQuestNavigation';
import { formatDailyPayoutLine } from '../../domain/services/questPayoutPreview';
import { HABIT_CATEGORY_BY_ID } from '../../data/content/habitCategories';
import { HabitCategoryIcon } from '../HabitCategoryIcon';
import { Button } from '../ui';
import { spacing, typography, useThemedStyles } from '../theme';
import { useMasterpieceSemanticTokens } from './semanticTokens';
import { mixToward } from './nocturne/hautesTerresSemantic';
import { LIFESTYLE_PRODUCT } from '../../config/lifestyleProduct';
import { masterpieceElevationForDa } from './tokens';
import { useMasterpieceDaVariant } from './da/MasterpieceDaContext';

const STATUS_LABEL: Record<DailyQuestCard['state'], string> = {
  offered: 'Disponible',
  active: 'En cours',
  ready: 'Prête à réclamer',
  claimed: 'Terminée',
  failed: 'Abandonnée',
  expired: 'Expirée',
};

export function habitCategoryForDailyCard(card: DailyQuestCard): HabitCategoryId {
  const route = resolveDailyOpenRoute(card);
  if (route.kind === 'category') {
    const target = route.target;
    if (target === 'alcool') return 'alcool';
    if (target === 'sans_ecran') return 'sans_ecran';
    if (target === 'personnel') return 'personnel';
    if (target === 'vape' || target === 'sport' || target === 'proches' || target === 'divers') {
      return target;
    }
  }
  return 'divers';
}

/** Liste groupée type prototype `.group` — bordures internes, rayon 18. */
export function MasterpieceMissionListGroup({
  children,
  testID = 'lifestyle-daily-missions-group',
}: {
  children: ReactNode;
  testID?: string;
}) {
  const semantic = useMasterpieceSemanticTokens();
  const daVariant = useMasterpieceDaVariant();
  const radius = masterpieceElevationForDa(daVariant).cardRadius;
  const styles = useThemedStyles(() => ({
    shell: {
      borderRadius: radius,
      overflow: 'hidden' as const,
      backgroundColor: semantic.surface.card,
      borderWidth: 1,
      borderColor: semantic.border.subtle,
    },
  }));
  return (
    <View style={styles.shell} testID={testID}>
      {children}
    </View>
  );
}

type CompactRowProps = {
  card: DailyQuestCard;
  busy: boolean;
  slotsFull: boolean;
  showDivider: boolean;
  onAccept: () => void;
  onReplace: () => void;
  onClaim: () => void;
  onAbandon: () => void;
  onOpen: () => void;
};

export function MasterpieceMissionCompactRow({
  card,
  busy,
  slotsFull,
  showDivider,
  onAccept,
  onReplace,
  onClaim,
  onAbandon,
  onOpen,
}: CompactRowProps) {
  const semantic = useMasterpieceSemanticTokens();
  const { width } = useWindowDimensions();
  const stackActions = width < 380;
  const t = card.template;
  if (!t?.title?.trim()) return null;

  const categoryId = habitCategoryForDailyCard(card);
  const categoryColor = HABIT_CATEGORY_BY_ID[categoryId]?.color ?? semantic.accent.interactive;
  const off = card.state === 'expired' || card.state === 'failed' || card.state === 'claimed';

  const subline = (() => {
    const status = STATUS_LABEL[card.state];
    if (card.state === 'active' || card.state === 'ready') {
      const prog = card.progress?.label;
      return prog ? `${status} · ${prog}` : status;
    }
    if (card.state === 'offered' && card.payout) {
      return `${status} · ${formatDailyPayoutLine(card.payout)}`;
    }
    if (card.state === 'claimed' && card.creditedGold != null && card.creditedGold > 0) {
      return `${status} · +${card.creditedGold} ${LIFESTYLE_PRODUCT ? 'pts' : 'or'}`;
    }
    return status;
  })();

  const styles = useThemedStyles(() => ({
    row: {
      flexDirection: (stackActions ? 'column' : 'row') as 'row' | 'column',
      alignItems: stackActions ? ('stretch' as const) : ('center' as const),
      gap: 10,
      paddingHorizontal: 12,
      paddingVertical: 12,
      minHeight: 62,
      opacity: off ? 0.72 : 1,
      borderTopWidth: showDivider ? 1 : 0,
      borderTopColor: semantic.border.subtle,
    },
    icon: {
      width: 36,
      height: 36,
      borderRadius: 12,
      alignItems: 'center' as const,
      justifyContent: 'center' as const,
      backgroundColor: mixToward(categoryColor, '#ffffff', 0.11),
    },
    main: { flex: 1, minWidth: 0, width: stackActions ? '100%' : undefined },
    title: { fontSize: 14, fontWeight: '700' as const, color: semantic.text.primary },
    sub: { ...typography.caption, fontSize: 12, color: semantic.text.secondary, marginTop: 3 },
    actions: {
      flexDirection: 'row' as const,
      flexShrink: 0,
      flexWrap: 'wrap' as const,
      gap: 6,
      alignItems: 'center' as const,
      justifyContent: stackActions ? ('flex-end' as const) : ('flex-start' as const),
      width: stackActions ? '100%' : undefined,
    },
  }));

  const action = (() => {
    if (card.state === 'offered') {
      return (
        <>
          <Button label="Accepter" compact onPress={onAccept} disabled={busy || slotsFull} />
          {card.canReplace ? (
            <Button label="Changer" variant="ghost" compact onPress={onReplace} disabled={busy} />
          ) : null}
        </>
      );
    }
    if (card.state === 'active') {
      return (
        <>
          <Button label={dailyActionLabel(card)} variant="secondary" compact onPress={onOpen} disabled={busy} />
          <Button label="Abandonner" variant="ghost" compact onPress={onAbandon} disabled={busy} />
        </>
      );
    }
    if (card.state === 'ready') {
      const pts =
        card.payout && card.payout.totalGold > 0
          ? `+${card.payout.totalGold} pts`
          : 'Réclamer';
      return (
        <Button
          label={pts}
          compact
          onPress={onClaim}
          disabled={busy}
          testID={`daily-mission-claim-${card.offerId}`}
        />
      );
    }
    return null;
  })();

  return (
    <View style={styles.row}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1, minWidth: 0 }}>
        <View style={styles.icon}>
          <HabitCategoryIcon categoryId={categoryId} size={20} color={categoryColor} />
        </View>
        <View style={styles.main}>
          <Text style={styles.title} numberOfLines={2} testID={`daily-mission-title-${card.offerId}`}>
            {t.title}
          </Text>
          <Text style={styles.sub} numberOfLines={2}>
            {subline}
          </Text>
        </View>
      </View>
      <View style={styles.actions}>{action}</View>
    </View>
  );
}

/** Ordre prototype : réclamer → en cours → disponibles → autres. */
export function sortDailyCardsForCompactGroup(cards: DailyQuestCard[]): DailyQuestCard[] {
  const rank = (s: DailyQuestCard['state']) => {
    if (s === 'ready') return 0;
    if (s === 'active') return 1;
    if (s === 'offered') return 2;
    if (s === 'claimed') return 3;
    return 4;
  };
  return [...cards].sort((a, b) => rank(a.state) - rank(b.state) || a.slotIndex - b.slotIndex);
}