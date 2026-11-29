import React, { useEffect, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { radius, spacing, typography, useColors, useThemedStyles } from './theme';

export function CollapsibleSection({
  title,
  hint,
  defaultOpen = false,
  open: controlledOpen,
  onOpenChange,
  onHeadLayout,
  children,
}: {
  title: string;
  hint?: string;
  defaultOpen?: boolean;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  /** Hauteur de l'en-tête (pour scroll vers contenu enfant). */
  onHeadLayout?: (height: number) => void;
  children: React.ReactNode;
}) {
  const colors = useColors();
  const styles = useThemedStyles((c) => ({
    wrap: {
      marginTop: spacing.md,
      borderRadius: radius.lg,
      borderWidth: 1,
      borderColor: c.line,
      backgroundColor: c.card,
      overflow: 'hidden',
    },
    head: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingVertical: spacing.md,
      paddingHorizontal: spacing.md,
      minHeight: 48,
    },
    title: { ...typography.subtitle, color: c.ink, fontSize: 16 },
    hint: { ...typography.caption, color: c.muted, marginTop: 2 },
    body: {
      paddingHorizontal: spacing.md,
      paddingBottom: spacing.md,
      borderTopWidth: 1,
      borderTopColor: c.line,
    },
  }));

  const [internalOpen, setInternalOpen] = useState(defaultOpen);
  const open = controlledOpen ?? internalOpen;
  const setOpen = (next: boolean) => {
    if (controlledOpen === undefined) setInternalOpen(next);
    onOpenChange?.(next);
  };

  useEffect(() => {
    if (defaultOpen && controlledOpen === undefined) {
      setInternalOpen(true);
    }
  }, [defaultOpen, controlledOpen]);

  return (
    <View style={styles.wrap}>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        onPress={() => setOpen(!open)}
        onLayout={onHeadLayout ? (e) => onHeadLayout(e.nativeEvent.layout.height) : undefined}
        style={({ pressed }) => [styles.head, pressed && { opacity: 0.9 }]}
        hitSlop={4}
      >
        <View style={{ flex: 1 }}>
          <Text style={styles.title}>{title}</Text>
          {hint ? <Text style={styles.hint}>{open ? 'Réduire' : hint}</Text> : null}
        </View>
        <Chevron down={!open} stroke={colors.gold} />
      </Pressable>
      {open ? <View style={styles.body}>{children}</View> : null}
    </View>
  );
}

function Chevron({ down, stroke }: { down: boolean; stroke: string }) {
  return (
    <Svg width={20} height={20} viewBox="0 0 20 20">
      <Path
        d={down ? 'M5 8 L10 13 L15 8' : 'M5 12 L10 7 L15 12'}
        stroke={stroke}
        strokeWidth={2}
        fill="none"
        strokeLinecap="round"
      />
    </Svg>
  );
}