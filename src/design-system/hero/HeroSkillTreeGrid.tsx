import React, { useMemo } from 'react';
import { LayoutChangeEvent, Pressable, Text, View } from 'react-native';
import Svg, { Line } from 'react-native-svg';
import { spacing, typography, useThemedStyles } from '../theme';
import type { HeroSkillBoard } from '../../domain/services/heroSkillService';
import { skillKindLabelFr } from '../../data/content/heroSkillTree';

type Props = {
  board: HeroSkillBoard;
  onSelect: (nodeId: string) => void;
};

type NodePos = { id: string; cx: number; cy: number };

const NODE_MIN_H = 88;
const ROW_HINT_H = 18;

import { pyramidRows } from './skillTreeLayout';

export function HeroSkillTreeGrid({ board, onSelect }: Props) {
  const [layout, setLayout] = React.useState({ w: 0, h: 0 });

  const styles = useThemedStyles((colors) => ({
    wrap: { position: 'relative', marginTop: spacing.sm },
    row: { flexDirection: 'row', flexWrap: 'nowrap', gap: spacing.sm, justifyContent: 'space-evenly', marginBottom: spacing.sm },
    node: {
      width: '31%',
      minHeight: NODE_MIN_H,
      borderRadius: 10,
      borderWidth: 1.5,
      padding: spacing.xs,
      alignItems: 'center',
      justifyContent: 'center',
    },
    nodeSolo: { width: '40%', alignSelf: 'center' },
    locked: { borderColor: colors.line, opacity: 0.5, backgroundColor: colors.bgElevated },
    available: { borderColor: colors.gold, backgroundColor: colors.card },
    acquired: { borderColor: colors.emerald, backgroundColor: colors.bgElevated },
    name: {
      ...typography.caption,
      fontWeight: '700',
      color: colors.ink,
      textAlign: 'center',
      fontSize: 11,
      zIndex: 2,
    },
    nodeContent: { zIndex: 2, alignItems: 'center', justifyContent: 'center' },
    cost: { ...typography.caption, color: colors.muted, fontSize: 10, marginTop: 2 },
    rowHint: { ...typography.caption, color: colors.muted, textAlign: 'center', width: '100%', marginBottom: spacing.xs },
    edge: { position: 'absolute', left: 0, top: 0 },
  }));

  const nodes = board.nodes;
  const rows = useMemo(() => pyramidRows(nodes), [nodes]);

  const nodeCentersById = useMemo(() => {
    const map = new Map<string, { cx: number; cy: number }>();
    if (layout.w <= 0) return map;
    let yCursor = 0;
    rows.forEach((row, ri) => {
      if (ri === 3) yCursor += ROW_HINT_H;
      if (ri === 4) yCursor += ROW_HINT_H;
      const rowH = NODE_MIN_H + spacing.sm;
      row.forEach((n, ci) => {
        let cx: number;
        if (row.length === 1) cx = layout.w / 2;
        else if (row.length === 2) cx = ci === 0 ? layout.w * 0.27 : layout.w * 0.73;
        else cx = ((ci + 0.5) / row.length) * layout.w;
        const cy = yCursor + NODE_MIN_H / 2;
        map.set(n.id, { cx, cy });
      });
      yCursor += rowH + (ri === 2 || ri === 3 ? ROW_HINT_H : 0);
    });
    return map;
  }, [layout.w, rows]);

  const nodePositions: NodePos[] = useMemo(() => {
    return nodes
      .map((n) => {
        const c = nodeCentersById.get(n.id);
        if (!c) return null;
        return { id: n.id, cx: c.cx, cy: c.cy };
      })
      .filter((x): x is NodePos => x != null);
  }, [nodeCentersById, nodes]);

  const edges = useMemo(() => {
    const byId = new Map(nodePositions.map((p) => [p.id, p]));
    const lines: { x1: number; y1: number; x2: number; y2: number; key: string }[] = [];
    for (const n of nodes) {
      for (const req of n.requires) {
        const from = byId.get(req);
        const to = byId.get(n.id);
        if (from && to) {
          lines.push({ x1: from.cx, y1: from.cy, x2: to.cx, y2: from.cy, key: `${req}->${n.id}:h` });
          lines.push({ x1: to.cx, y1: from.cy, x2: to.cx, y2: to.cy, key: `${req}->${n.id}:v` });
        }
      }
    }
    return lines;
  }, [nodePositions, nodes]);

  const onLayoutRoot = (e: LayoutChangeEvent) => {
    const { width, height } = e.nativeEvent.layout;
    setLayout({ w: width, h: height });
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
          {ri === 3 ? <Text style={styles.rowHint}>Spécialisations</Text> : null}
          {ri === 4 ? <Text style={styles.rowHint}>Ultime</Text> : null}
          <View style={[styles.row, row.length === 1 && { justifyContent: 'center' }]}>
            {row.map((n) => (
              <Pressable
                key={n.id}
                accessibilityRole="button"
                accessibilityState={{ selected: n.state === 'acquired' }}
                style={[
                  styles.node,
                  row.length === 1 && styles.nodeSolo,
                  n.state === 'locked' && styles.locked,
                  n.state === 'available' && styles.available,
                  n.state === 'acquired' && styles.acquired,
                ]}
                onPress={() => onSelect(n.id)}
              >
                <View style={styles.nodeContent}>
                  <Text style={styles.name} numberOfLines={2} ellipsizeMode="tail">
                    {n.name}
                    {n.state === 'acquired' ? ' ✓' : ''}
                  </Text>
                  <Text style={styles.cost}>
                    {skillKindLabelFr(n.kind)} · {n.cost} pt{n.cost > 1 ? 's' : ''}
                  </Text>
                </View>
              </Pressable>
            ))}
          </View>
        </View>
      ))}
    </View>
  );
}