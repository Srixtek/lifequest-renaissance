import type { ReactNode } from 'react';
import { Pressable, Text, View } from 'react-native';
import { ChevronRight, type LucideIcon } from 'lucide-react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { spacing, typography, useThemedStyles } from '../theme';
import { useMasterpieceSemanticTokens } from './semanticTokens';
import { MasterpieceCard } from './MasterpieceCard';

type RowContentProps = {
  title: string;
  subtitle?: string;
  accentColor?: string;
  icon?: LucideIcon;
  leading?: ReactNode;
  trailing?: ReactNode;
};

/** En-tête de ligne DS (sans interaction) — listes quêtes / suivi jour. */
export function MasterpieceListRowContent({
  title,
  subtitle,
  accentColor,
  icon: Icon,
  leading,
  trailing,
}: RowContentProps) {
  const semantic = useMasterpieceSemanticTokens();
  const titleColor = accentColor ?? semantic.text.primary;
  const styles = useThemedStyles(() => ({
    tile: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
      paddingVertical: spacing.xs,
    },
    name: { ...typography.subtitle, flex: 1, fontWeight: '700' as const },
    count: { ...typography.caption, color: semantic.text.secondary },
  }));

  return (
    <View style={styles.tile}>
      {leading}
      {Icon ? <Icon size={28} color={titleColor} /> : null}
      <View style={{ flex: 1 }}>
        <Text style={[styles.name, { color: titleColor }]} numberOfLines={2}>
          {title}
        </Text>
        {subtitle ? <Text style={styles.count}>{subtitle}</Text> : null}
      </View>
      {trailing}
    </View>
  );
}

type Props = RowContentProps & {
  testID?: string;
  accessibilityLabel?: string;
  enteringDelayMs?: number;
  onPress: () => void;
};

/** Ligne de liste premium (hub habitudes, paramètres, succès). */
export function MasterpieceListRow({
  title,
  subtitle,
  accentColor,
  icon: Icon,
  leading,
  testID,
  accessibilityLabel,
  enteringDelayMs = 0,
  onPress,
}: Props) {
  const semantic = useMasterpieceSemanticTokens();
  const chevronColor = accentColor ?? semantic.text.secondary;

  return (
    <Animated.View
      testID={testID}
      accessibilityLabel={accessibilityLabel ?? (subtitle ? `${title}, ${subtitle}` : title)}
      entering={FadeInDown.delay(enteringDelayMs).duration(280)}
    >
      <MasterpieceCard enteringDelayMs={0} accentBorderColor={accentColor} style={{ marginBottom: 0 }}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={accessibilityLabel ?? title}
          onPress={onPress}
          style={({ pressed }) => [pressed && { opacity: 0.88 }]}
        >
          <MasterpieceListRowContent
            title={title}
            subtitle={subtitle}
            accentColor={accentColor}
            icon={Icon}
            leading={leading}
            trailing={<ChevronRight size={20} color={chevronColor} style={{ opacity: 0.65 }} />}
          />
        </Pressable>
      </MasterpieceCard>
    </Animated.View>
  );
}