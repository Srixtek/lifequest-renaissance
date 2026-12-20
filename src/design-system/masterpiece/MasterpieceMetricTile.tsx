import type { ReactNode } from 'react';
import { Pressable, Text, View } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { spacing, typography, useThemedStyles } from '../theme';
import { masterpieceElevation } from './tokens';
import { useMasterpieceSemanticTokens } from './semanticTokens';

type Props = {
  label: string;
  value: string;
  hint?: string;
  secondaryHint?: string;
  accent?: boolean;
  borderColor?: string;
  leading?: ReactNode;
  onPress?: () => void;
  testID?: string;
  /** Répartition égale en rangée (pilotes nocturne, petits viewports). */
  distribute?: boolean;
};

export function MasterpieceMetricTile({
  label,
  value,
  hint,
  secondaryHint,
  accent,
  borderColor,
  leading,
  onPress,
  testID,
  distribute = true,
}: Props) {
  const semantic = useMasterpieceSemanticTokens();
  const gradId = `metricGrad-${label.replace(/\s/g, '-')}`;
  const styles = useThemedStyles(() => ({
    wrap: {
      ...(distribute
        ? { flex: 1, flexBasis: 0, minWidth: 0, flexShrink: 1 }
        : { flexGrow: 1, flexBasis: '31%', flexShrink: 1, minWidth: 72 }),
      borderRadius: masterpieceElevation.cardRadius,
      overflow: 'hidden',
      borderWidth: masterpieceElevation.surfaceBorderWidth,
      borderColor: borderColor ?? semantic.border.strong,
      minHeight: 68,
      justifyContent: 'flex-end',
      paddingHorizontal: spacing.sm,
      paddingVertical: spacing.xs + 2,
    },
    labelRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
    label: {
      ...typography.caption,
      fontSize: 11,
      color: semantic.text.secondary,
      flex: 1,
      minWidth: 0,
    },
    value: {
      ...typography.subtitle,
      fontSize: 17,
      color: accent ? semantic.accent.rewardBright : semantic.text.primary,
      fontWeight: '800',
      marginTop: 2,
    },
    hint: { ...typography.caption, fontSize: 10, color: semantic.text.secondary, marginTop: 2 },
  }));

  const content = (
    <>
      <Svg width="100%" height="100%" style={{ position: 'absolute', left: 0, top: 0, right: 0, bottom: 0 }}>
        <Defs>
          <LinearGradient id={gradId} x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor={semantic.chart.gradientStart} stopOpacity="1" />
            <Stop offset="1" stopColor={semantic.chart.gradientEnd} stopOpacity="1" />
          </LinearGradient>
        </Defs>
        <Rect x="0" y="0" width="100%" height="100%" fill={`url(#${gradId})`} />
      </Svg>
      <View style={styles.labelRow}>
        {leading}
        <Text style={styles.label} numberOfLines={2} adjustsFontSizeToFit minimumFontScale={0.75}>
          {label}
        </Text>
      </View>
      <Text style={styles.value} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8}>
        {value}
      </Text>
      {hint ? (
        <Text style={styles.hint} numberOfLines={2} adjustsFontSizeToFit minimumFontScale={0.7}>
          {hint}
        </Text>
      ) : null}
      {secondaryHint ? (
        <Text style={styles.hint} numberOfLines={2}>
          {secondaryHint}
        </Text>
      ) : null}
    </>
  );

  if (onPress) {
    return (
      <Pressable
        testID={testID}
        accessibilityRole="button"
        onPress={onPress}
        style={({ pressed }) => [styles.wrap, pressed && { opacity: 0.9 }]}
      >
        {content}
      </Pressable>
    );
  }

  return (
    <View style={styles.wrap} testID={testID}>
      {content}
    </View>
  );
}