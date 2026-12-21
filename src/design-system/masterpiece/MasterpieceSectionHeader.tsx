import type { ReactNode } from 'react';
import { Text, View } from 'react-native';
import type { LucideIcon } from 'lucide-react-native';
import Animated, { FadeInRight } from 'react-native-reanimated';
import { spacing, typography, useThemedStyles } from '../theme';
import { useMasterpieceSemanticTokens } from './semanticTokens';
import { useMasterpieceDaVariant } from './da/MasterpieceDaContext';

type Props = {
  title: string;
  subtitle?: string;
  icon?: LucideIcon;
  trailing?: ReactNode;
  animateEntry?: boolean;
};

export function MasterpieceSectionHeader({ title, subtitle, icon: Icon, trailing, animateEntry = true }: Props) {
  const semantic = useMasterpieceSemanticTokens();
  const nocturne = useMasterpieceDaVariant() === 'nocturne';
  const styles = useThemedStyles(() => ({
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginTop: spacing.md,
      marginBottom: spacing.sm,
      gap: spacing.sm,
    },
    left: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, flex: 1 },
    iconWrap: {
      width: 36,
      height: 36,
      borderRadius: 10,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: semantic.surface.inset,
      borderWidth: 1,
      borderColor: semantic.border.strong,
    },
    title: {
      ...typography.subtitle,
      color: semantic.text.primary,
      fontWeight: '800',
      ...(nocturne
        ? { fontSize: 13, letterSpacing: 0.8, textTransform: 'uppercase' as const }
        : null),
    },
    sub: { ...typography.caption, color: semantic.text.secondary, marginTop: 2 },
  }));

  const content = (
    <>
      <View style={styles.left}>
        {Icon ? (
          <View style={styles.iconWrap}>
            <Icon size={20} color={semantic.accent.interactive} />
          </View>
        ) : null}
        <View style={{ flex: 1 }}>
          <Text style={styles.title}>{title}</Text>
          {subtitle ? <Text style={styles.sub}>{subtitle}</Text> : null}
        </View>
      </View>
      {trailing}
    </>
  );

  if (!animateEntry) return <View style={styles.row}>{content}</View>;
  return (
    <Animated.View entering={FadeInRight.duration(300)} style={styles.row}>
      {content}
    </Animated.View>
  );
}