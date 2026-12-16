import React from 'react';
import { Pressable, Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { radius, spacing, typography, useColors, useThemedStyles } from './theme';
import { CategoryIcon } from './icons';
import type { GoalTemplate } from '@/src/data/content/goalTemplates';
import type { TrackingStatus } from '@/src/domain/models/types';
import { ProgressBar } from './ProgressBar';

const STATUS_LABELS: Record<TrackingStatus, string> = {
  unknown: 'Non renseigné',
  success: 'Accompli',
  partial: 'Partiel',
  miss: 'Écart',
  paused: 'En pause',
};

export function QuestCard({
  title,
  category,
  status,
  statusLabel,
  targetLabel,
  valueLabel,
  progress,
  onPress,
  children,
  compact,
  showHeader = true,
  embedded = false,
}: {
  title: string;
  category?: GoalTemplate['category'];
  status: TrackingStatus;
  statusLabel?: string;
  targetLabel?: string;
  valueLabel?: string;
  progress?: number;
  onPress?: () => void;
  children?: React.ReactNode;
  compact?: boolean;
  /** Masque l’en-tête (liste MASTERPIECE fournit MasterpieceListRowContent). */
  showHeader?: boolean;
  /** Contenu seul dans une MasterpieceCard parente. */
  embedded?: boolean;
}) {
  const palette = useColors();
  const styles = useThemedStyles((c) => ({
    card: {
      marginTop: spacing.sm,
      paddingVertical: spacing.sm,
      paddingHorizontal: spacing.md,
      borderRadius: radius.md,
      borderWidth: 1,
      borderColor: c.lineBright,
      backgroundColor: c.card,
    },
    cardCompact: {
      marginTop: spacing.xs,
      paddingVertical: spacing.xs,
      paddingHorizontal: spacing.sm,
      borderRadius: radius.sm,
    },
    frame: { position: 'absolute' as const, top: 0, left: 0, right: 0 },
    header: { flexDirection: 'row' as const, alignItems: 'flex-start', gap: spacing.sm },
    iconWrapCompact: {
      width: 26,
      height: 26,
      borderRadius: radius.sm,
    },
    iconWrap: {
      width: 34,
      height: 34,
      borderRadius: radius.sm,
      backgroundColor: c.mist,
      alignItems: 'center' as const,
      justifyContent: 'center' as const,
    },
    headerText: { flex: 1, flexShrink: 1, minWidth: 0 },
    title: { ...typography.subtitle, color: c.ink },
    meta: { ...typography.caption, color: c.muted, marginTop: 2 },
    badge: {
      borderWidth: 1,
      borderRadius: radius.sm,
      paddingHorizontal: 8,
      paddingVertical: 4,
      flexShrink: 0,
      alignSelf: 'flex-start' as const,
      maxWidth: '38%',
    },
    badgeText: { fontSize: 11, fontWeight: '600' as const },
    value: { ...typography.caption, color: c.muted, marginTop: spacing.sm },
  }));

  const statusTone: Record<TrackingStatus, string> = {
    unknown: palette.muted,
    success: palette.success,
    partial: palette.warn,
    miss: palette.danger,
    paused: palette.muted,
  };
  const statusColor = statusTone[status] ?? palette.muted;
  const badgeText = statusLabel ?? STATUS_LABELS[status];

  const content = (
    <>
      {showHeader ? (
        <View style={styles.header}>
          {category ? (
            <View style={[styles.iconWrap, compact && styles.iconWrapCompact]}>
              <CategoryIcon category={category} size={compact ? 20 : 26} />
            </View>
          ) : null}
          <View style={styles.headerText}>
            <Text style={styles.title} numberOfLines={2}>
              {title}
            </Text>
            {targetLabel ? (
              <Text style={styles.meta} numberOfLines={2}>
                {targetLabel}
              </Text>
            ) : null}
          </View>
          <View style={[styles.badge, { borderColor: statusColor }]}>
            <Text style={[styles.badgeText, { color: statusColor }]} numberOfLines={1}>
              {badgeText}
            </Text>
          </View>
        </View>
      ) : null}
      {valueLabel ? <Text style={styles.value}>Aujourd'hui : {valueLabel}</Text> : null}
      {progress != null ? <ProgressBar progress={progress} height={8} /> : null}
      {children}
    </>
  );

  const cardStyle = [
    styles.card,
    compact && styles.cardCompact,
    embedded && {
      marginTop: 0,
      paddingVertical: 0,
      paddingHorizontal: 0,
      borderWidth: 0,
      backgroundColor: 'transparent' as const,
    },
  ];

  if (onPress) {
    return (
      <Pressable
        onPress={onPress}
        accessibilityRole="button"
        style={({ pressed }) => [...cardStyle, pressed && { opacity: 0.92 }]}
      >
        {!embedded ? <CardFrame frameStyle={styles.frame} stroke={palette.goldDim} /> : null}
        {content}
      </Pressable>
    );
  }

  return (
    <View style={cardStyle}>
      {!embedded ? <CardFrame frameStyle={styles.frame} stroke={palette.goldDim} /> : null}
      {content}
    </View>
  );
}

function CardFrame({ frameStyle, stroke }: { frameStyle: object; stroke: string }) {
  return (
    <Svg width="100%" height={8} viewBox="0 0 300 8" preserveAspectRatio="none" style={frameStyle}>
      <Path d="M0 6 Q150 0 300 6" stroke={stroke} strokeWidth="1" fill="none" opacity={0.5} />
    </Svg>
  );
}

export function AdventureQuestCard({
  title,
  description,
  onPress,
}: {
  title: string;
  description: string;
  onPress: () => void;
}) {
  const stylesAdv = useThemedStyles((c) => ({
    wrap: {
      marginTop: spacing.md,
      padding: spacing.lg,
      borderRadius: radius.lg,
      borderWidth: 1,
      borderColor: c.goldDim,
      backgroundColor: c.mist,
    },
    title: { ...typography.title, color: c.gold, fontSize: 20 },
    body: { ...typography.body, color: c.ink, marginTop: spacing.sm },
    cta: { ...typography.caption, color: c.gold, marginTop: spacing.md, fontWeight: '700' as const },
  }));
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      style={({ pressed }) => [stylesAdv.wrap, pressed && { opacity: 0.9 }]}
    >
      <Text style={stylesAdv.title}>{title}</Text>
      <Text style={stylesAdv.body}>{description}</Text>
      <Text style={stylesAdv.cta}>Explorer →</Text>
    </Pressable>
  );
}

export function EmptyState({ title, hint }: { title: string; hint: string }) {
  const stylesEmpty = useThemedStyles((c) => ({
    wrap: {
      marginTop: spacing.lg,
      padding: spacing.lg,
      alignItems: 'center' as const,
      borderRadius: radius.lg,
      borderWidth: 1,
      borderColor: c.line,
      borderStyle: 'dashed' as const,
    },
    title: { ...typography.subtitle, color: c.ink, textAlign: 'center' as const },
    hint: { ...typography.caption, color: c.muted, marginTop: spacing.sm, textAlign: 'center' as const },
  }));
  return (
    <View style={stylesEmpty.wrap}>
      <Text style={stylesEmpty.title}>{title}</Text>
      <Text style={stylesEmpty.hint}>{hint}</Text>
    </View>
  );
}