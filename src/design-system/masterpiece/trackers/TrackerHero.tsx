import type { ReactNode } from 'react';
import { Text, View } from 'react-native';
import type { LucideIcon } from 'lucide-react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { spacing, typography, useThemedStyles } from '../../theme';
import { useMasterpieceSemanticTokens } from '../semanticTokens';
import { MasterpieceCard } from '../MasterpieceCard';

type Props = {
  kicker?: string;
  title?: string;
  subtitle?: string;
  icon?: LucideIcon;
  testID?: string;
  children?: ReactNode;
  enteringDelayMs?: number;
};

export function TrackerHero({ kicker, title, subtitle, icon: Icon, testID, children, enteringDelayMs = 0 }: Props) {
  const semantic = useMasterpieceSemanticTokens();
  const styles = useThemedStyles(() => ({
    row: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm },
    iconWrap: {
      width: 44,
      height: 44,
      borderRadius: 12,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: semantic.surface.inset,
      borderWidth: 1,
      borderColor: semantic.border.strong,
    },
    kicker: { ...typography.caption, color: semantic.text.secondary, fontSize: 11, textTransform: 'uppercase' },
    title: { ...typography.subtitle, color: semantic.text.primary, fontWeight: '800', marginTop: 2 },
    sub: { ...typography.caption, color: semantic.text.secondary, marginTop: 4 },
  }));

  return (
    <Animated.View entering={FadeInDown.delay(enteringDelayMs).duration(320)} testID={testID}>
      <MasterpieceCard style={{ marginBottom: spacing.sm }}>
        {(kicker || title || Icon) ? (
          <View style={styles.row}>
            {Icon ? (
              <View style={styles.iconWrap}>
                <Icon size={22} color={semantic.accent.interactive} />
              </View>
            ) : null}
            <View style={{ flex: 1 }}>
              {kicker ? <Text style={styles.kicker}>{kicker}</Text> : null}
              {title ? <Text style={styles.title}>{title}</Text> : null}
              {subtitle ? <Text style={styles.sub}>{subtitle}</Text> : null}
            </View>
          </View>
        ) : null}
        {children}
      </MasterpieceCard>
    </Animated.View>
  );
}