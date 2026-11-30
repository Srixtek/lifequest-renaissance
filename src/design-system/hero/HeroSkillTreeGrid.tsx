import React, { useMemo } from 'react';
import { LayoutChangeEvent, Pressable, Text, View } from 'react-native';
import Svg, { Line } from 'react-native-svg';
import { spacing, typography, useThemedStyles } from '../theme';
import type { HeroSkillBoard } from '../../domain/services/heroSkillService';

type Props = {
  board: HeroSkillBoard;
  onSelect: (nodeId: string) => void;
};

type NodePos = { id: string; cx: number; cy: number };

export function HeroSkillTreeGrid({ board, onSelect }: Props) {
  const [layout, setLayout] = React.useState({ w: 0, h: 0 });
  const [anchors, setAnchors] = React.useState<Record<string, { x: number; y: number }>>({});

  const styles = useThemedStyles((colors) => ({
    wrap: { position: 'relative', marginTop: spacing.sm },
    grid: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: spacing.sm,
      justifyContent: 'space-between',
    },
    node: {
      width: '31%',
      minHeight: 88,
      borderRadius: 10,
      borderWidth: 1.5,
      padding: spacing.xs,
      alignItems: 'center',
      justifyContent: 'center',
    },
    locked: { borderColor: colors.line, opacity: 0.5 },
    available: { borderColor: colors.gold, backgroundColor: colors.card },
    acquired: { borderColor: colors.emerald, backgroundColor: colors.bgElevated },
    name: { ...typography.caption, fontWeight: '700', color: colors.ink, textAlign: 'center', fontSize: 11 },
    cost: { ...typography.caption, color: colors.muted, fontSize: 10, marginTop: 2 },
    rowHint: { ...typography.caption, color: colors.muted, textAlign: 'center', width: '100%', marginBottom: spacing.xs },
    edge: { position: 'absolute', left: 0, top: 0 },
  }));

  const nodes = board.nodes;
  const rows: (typeof nodes)[] = [];
  for (let i = 0; i < nodes.length; i += 2) {
    rows.push(nodes.slice(i, i + 2));
  }

  const nodePositions: NodePos[] = useMemo(() => {
    return nodes
      .map((n) => {
        const a = anchors[n.id];
        if (!a) return null;
        return { id: n.id, cx: a.x, cy: a.y };
      })
      .filter((x): x is NodePos => x != null);
  }, [anchors, nodes]);

  const edges = useMemo(() => {
    const byId = new Map(nodePositions.map((p) => [p.id, p]));
    const lines: { x1: number; y1: number; x2: number; y2: number; key: string }[] = [];
    for (const n of nodes) {
      for (const req of n.requires) {
        const from = byId.get(req);
        const to = byId.get(n.id);
        if (from && to) {
          lines.push({ x1: from.cx, y1: from.cy, x2: to.cx, y2: to.cy, key: `${req}->${n.id}` });
        }
      }
    }
    return lines;
  }, [nodePositions, nodes]);

  const onLayoutRoot = (e: LayoutChangeEvent) => {
    const { width, height } = e.nativeEvent.layout;
    setLayout({ w: width, h: height });
  };

  const registerAnchor = (id: string) => (e: LayoutChangeEvent) => {
    const { x, y, width, height } = e.nativeEvent.layout;
    setAnchors((prev) => {
      const cx = x + width / 2;
      const cy = y + height / 2;
      const cur = prev[id];
      if (cur && Math.abs(cur.x - cx) < 0.5 && Math.abs(cur.y - cy) < 0.5) return prev;
      return { ...prev, [id]: { x: cx, y: cy } };
    });
  };

  return (
    <View accessibilityRole="list" style={styles.wrap} onLayout={onLayoutRoot}>
      {layout.w > 0 && layout.h > 0 ? (
        <Svg width={layout.w} height={layout.h} style={styles.edge} pointerEvents="none">
          {edges.map((e) => (
            <Line
              key={e.key}
              x1={e.x1}
              y1={e.y1}
              x2={e.x2}
              y2={e.y2}
              stroke="rgba(212, 168, 67, 0.55)"
              strokeWidth={2}
            />
          ))}
        </Svg>
      ) : null}
      {rows.map((row, ri) => (
        <View key={`row-${ri}`}>
          {ri === 2 ? <Text style={styles.rowHint}>Spécialisations</Text> : null}
          {ri === 3 ? <Text style={styles.rowHint}>Ultime</Text> : null}
          <View style={styles.grid}>
            {row.map((n) => (
              <Pressable
                key={n.id}
                onLayout={registerAnchor(n.id)}
                accessibilityRole="button"
                accessibilityState={{ disabled: n.state !== 'available', selected: n.state === 'acquired' }}
                style={[
                  styles.node,
                  n.state === 'locked' && styles.locked,
                  n.state === 'available' && styles.available,
                  n.state === 'acquired' && styles.acquired,
                ]}
                onPress={() => {
                  if (n.state === 'available') onSelect(n.id);
                }}
                disabled={n.state !== 'available'}
              >
                <Text style={styles.name} numberOfLines={2}>
                  {n.name}
                  {n.state === 'acquired' ? ' ✓' : ''}
                </Text>
                <Text style={styles.cost}>
                  {n.kind} · {n.cost} pt{n.cost > 1 ? 's' : ''}
                </Text>
              </Pressable>
            ))}
          </View>
        </View>
      ))}
    </View>
  );
}