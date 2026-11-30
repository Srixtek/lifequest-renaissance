import React from 'react';
import { Pressable, Text, View } from 'react-native';
import { spacing, typography, useThemedStyles } from '../theme';
import type { HeroSkillBoard } from '../../domain/services/heroSkillService';

type Props = {
  board: HeroSkillBoard;
  onSelect: (nodeId: string) => void;
};

/** Arbre 6 nœuds — disposition 2×3 (1→2, 3→4|5, 6 ultime). */
export function HeroSkillTreeGrid({ board, onSelect }: Props) {
  const styles = useThemedStyles((colors) => ({
    grid: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: spacing.sm,
      justifyContent: 'space-between',
      marginTop: spacing.sm,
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
  }));

  const nodes = board.nodes;
  const rows: (typeof nodes)[] = [];
  for (let i = 0; i < nodes.length; i += 2) {
    rows.push(nodes.slice(i, i + 2));
  }

  return (
    <View accessibilityRole="list">
      {rows.map((row, ri) => (
        <View key={`row-${ri}`}>
          {ri === 2 ? <Text style={styles.rowHint}>Spécialisations</Text> : null}
          {ri === 3 ? <Text style={styles.rowHint}>Ultime</Text> : null}
          <View style={styles.grid}>
            {row.map((n) => (
              <Pressable
                key={n.id}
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