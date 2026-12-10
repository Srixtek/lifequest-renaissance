import type { ReactNode } from 'react';
import { spacing, typography, useThemedStyles } from '../theme';
import { useMasterpieceSemanticTokens } from './semanticTokens';
import { MasterpieceCard } from './MasterpieceCard';

type ShellProps = {
  children: ReactNode;
  dimmed?: boolean;
};

/** Conteneur carte mission renouvelable — surface DS (M1, hors logique M2). */
export function MasterpieceMissionCardShell({ children, dimmed }: ShellProps) {
  return (
    <MasterpieceCard
      enteringDelayMs={0}
      style={{
        marginTop: spacing.xs,
        marginBottom: 0,
        ...(dimmed ? { opacity: 0.55 } : null),
      }}
    >
      {children}
    </MasterpieceCard>
  );
}

export function useMasterpieceMissionCardStyles() {
  const semantic = useMasterpieceSemanticTokens();
  return useThemedStyles(() => ({
    cardHead: { flexDirection: 'row' as const, alignItems: 'flex-start' as const, gap: spacing.sm },
    cardTitle: { ...typography.subtitle, color: semantic.text.primary, flex: 1, minWidth: 0, fontWeight: '700' as const },
    badge: {
      borderWidth: 1,
      borderRadius: 8,
      paddingHorizontal: spacing.xs,
      paddingVertical: 2,
      borderColor: semantic.border.subtle,
    },
    badgeText: { ...typography.caption, fontWeight: '600' as const },
    instruction: { ...typography.body, color: semantic.text.secondary, marginTop: spacing.xs },
    meta: { ...typography.caption, color: semantic.text.secondary, marginTop: 2 },
    progress: { ...typography.caption, color: semantic.text.secondary, marginTop: spacing.xs },
    progressOk: { color: semantic.feedback.success },
    reward: { ...typography.caption, color: semantic.accent.reward, marginTop: spacing.xs, fontWeight: '600' as const },
    small: { ...typography.caption, color: semantic.text.secondary, marginTop: spacing.xs },
    actions: { flexDirection: 'row' as const, alignItems: 'center' as const, gap: spacing.sm, marginTop: spacing.sm },
    actionMain: { flex: 1 },
    barTrack: {
      height: 6,
      borderRadius: 3,
      backgroundColor: semantic.surface.inset,
      marginTop: spacing.xs,
      overflow: 'hidden' as const,
    },
    barFill: { height: '100%' as const, backgroundColor: semantic.accent.brand, borderRadius: 3 },
  }));
}