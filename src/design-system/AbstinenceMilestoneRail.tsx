import { useEffect, useRef, type ElementRef } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import Svg, { Circle, Line } from 'react-native-svg';
import type { MilestoneRailNode } from '../domain/rules/abstinenceMilestone';
import { spacing, typography, useColors, useThemedStyles } from './theme';

const NODE = 32;
const GAP = 10;

function nodeCenterX(index: number): number {
  return index * (NODE + GAP) + NODE / 2;
}

export function AbstinenceMilestoneRail({
  nodes,
  stepGold,
  accessibilityLabel,
  onStepPress,
}: {
  nodes: MilestoneRailNode[];
  stepGold: number;
  accessibilityLabel?: string;
  /** Clic sur un palier atteint mais non confirmé → ouvrir la confirmation de récompense. */
  onStepPress?: (step: number, state: MilestoneRailNode['state']) => void;
}) {
  const colors = useColors();
  const scrollRef = useRef<ElementRef<typeof ScrollView>>(null);
  const styles = useThemedStyles((c) => ({
    wrap: { marginTop: spacing.md },
    caption: { ...typography.caption, color: c.muted, marginBottom: spacing.xs, textAlign: 'center' },
    scroll: { maxHeight: NODE + 36 },
  }));

  const nextIdx = nodes.findIndex((n) => n.state === 'next');
  const focusIdx = nextIdx >= 0 ? nextIdx : Math.max(0, nodes.length - 1);

  useEffect(() => {
    const x = Math.max(0, nodeCenterX(focusIdx) - 80);
    scrollRef.current?.scrollTo({ x, animated: true });
  }, [focusIdx, nodes.length]);

  if (nodes.length === 0) return null;

  const width = nodes.length * (NODE + GAP);

  const strokeFor = (state: MilestoneRailNode['state']) => {
    if (state === 'paid' || state === 'validated_zero') return colors.success;
    if (state === 'reached_unconfirmed') return colors.warn;
    if (state === 'next') return colors.gold;
    return colors.line;
  };

  const fillFor = (state: MilestoneRailNode['state']) => {
    if (state === 'paid') return colors.cardHighlight;
    if (state === 'validated_zero') return colors.mist;
    if (state === 'reached_unconfirmed') return colors.cardHighlight;
    if (state === 'next') return colors.cardHighlight;
    return colors.card;
  };

  return (
    <View style={styles.wrap} accessibilityLabel={accessibilityLabel ?? 'Frise des paliers de 30 minutes'}>
      <Text style={styles.caption}>Paliers · +{stepGold} or chacun (plafond journalier)</Text>
      <ScrollView
        ref={scrollRef}
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.scroll}
        contentContainerStyle={{ paddingHorizontal: spacing.sm, alignItems: 'center' }}
      >
        <View>
          <Svg width={width} height={NODE} accessibilityElementsHidden>
            <Line x1={0} y1={NODE / 2} x2={width} y2={NODE / 2} stroke={colors.line} strokeWidth={2} />
            {nodes.map((n, i) => {
              const cx = nodeCenterX(i);
              return (
                <Circle
                  key={n.step}
                  cx={cx}
                  cy={NODE / 2}
                  r={NODE / 2 - 2}
                  fill={fillFor(n.state)}
                  stroke={strokeFor(n.state)}
                  strokeWidth={n.state === 'next' ? 2.5 : 1.5}
                />
              );
            })}
          </Svg>
          <View style={{ flexDirection: 'row', width }}>
            {nodes.map((n) => {
              const tappable = n.state === 'reached_unconfirmed' && onStepPress;
              const body = (
                <Text
                  style={{
                    ...typography.caption,
                    fontSize: 10,
                    color:
                      n.state === 'next'
                        ? colors.gold
                        : n.state === 'reached_unconfirmed'
                          ? colors.warn
                          : colors.muted,
                  }}
                  numberOfLines={1}
                >
                  {n.state === 'paid' ? '✓' : n.state === 'validated_zero' ? '○' : n.label}
                </Text>
              );
              return (
                <View
                  key={n.step}
                  style={{
                    width: NODE + GAP,
                    alignItems: 'center',
                    marginTop: 4,
                  }}
                >
                  {tappable ? (
                    <Pressable
                      onPress={() => onStepPress!(n.step, n.state)}
                      accessibilityRole="button"
                      hitSlop={12}
                      style={{ minWidth: NODE + GAP, minHeight: 44, justifyContent: 'center', alignItems: 'center' }}
                    >
                      {body}
                    </Pressable>
                  ) : (
                    body
                  )}
                </View>
              );
            })}
          </View>
        </View>
      </ScrollView>
    </View>
  );
}