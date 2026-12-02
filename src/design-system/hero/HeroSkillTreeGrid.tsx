import React, { useMemo } from 'react';
import { Pressable, Text, View } from 'react-native';
import { spacing, typography, useThemedStyles } from '../theme';
import type { HeroSkillBoard } from '../../domain/services/heroSkillService';
import { skillKindLabelFr } from '../../data/content/heroSkillTree';
import { GameIcon } from '../GameIcon';
import { pyramidRows } from './skillTreeLayout';

type Props = {
  board: HeroSkillBoard;
  onSelect: (nodeId: string) => void;
};

const NODE_MIN_H = 88;
const ROW_HINT_H = 18;
const CONNECTOR_H = 10;

export function HeroSkillTreeGrid({ board, onSelect }: Props) {
  const styles = useThemedStyles((colors) => ({
    wrap: { marginTop: spacing.sm },
    connector: {
      alignSelf: 'center',
      width: 2,
      height: CONNECTOR_H,
      backgroundColor: 'rgba(212, 168, 67, 0.55)',
      marginVertical: 2,
    },
    connectorRow: {
      flexDirection: 'row',
      justifyContent: 'space-evenly',
      marginVertical: 2,
      paddingHorizontal: '8%',
    },
    connectorBranch: { width: 2, height: CONNECTOR_H, backgroundColor: 'rgba(212, 168, 67, 0.55)' },
    connectorSoloLeft: {
      alignSelf: 'flex-start',
      marginLeft: '17%',
      width: 2,
      height: CONNECTOR_H,
      backgroundColor: 'rgba(212, 168, 67, 0.55)',
      marginVertical: 2,
    },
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
    locked: { borderColor: colors.line, backgroundColor: colors.card, borderStyle: 'dashed' as const },
    available: { borderColor: colors.gold, backgroundColor: colors.card },
    acquired: { borderColor: colors.emerald, backgroundColor: colors.bgElevated },
    name: {
      ...typography.caption,
      fontWeight: '700',
      color: colors.ink,
      textAlign: 'center',
      fontSize: 11,
    },
    nodeContent: { alignItems: 'center', justifyContent: 'center' },
    cost: { ...typography.caption, color: colors.muted, fontSize: 10, marginTop: 2 },
    rowHint: { ...typography.caption, color: colors.muted, textAlign: 'center', width: '100%', marginBottom: spacing.xs },
    lockBadge: { marginBottom: 2 },
  }));

  const nodes = board.nodes;
  const rows = useMemo(() => pyramidRows(nodes), [nodes]);

  return (
    <View accessibilityRole="list" style={styles.wrap}>
      {rows.map((row, ri) => (
        <View key={`row-${ri}`}>
          {ri === 1 || ri === 2 ? <View style={styles.connector} accessibilityElementsHidden importantForAccessibility="no" /> : null}
          {ri === 3 ? (
            <View style={styles.connectorRow} accessibilityElementsHidden importantForAccessibility="no">
              <View style={styles.connector} />
              <View style={styles.connectorBranch} />
              <View style={styles.connectorBranch} />
            </View>
          ) : null}
          {ri === 4 ? <View style={styles.connectorSoloLeft} accessibilityElementsHidden importantForAccessibility="no" /> : null}
          {ri === 3 ? <Text style={styles.rowHint}>Spécialisations</Text> : null}
          <View style={[styles.row, row.length === 1 && { justifyContent: 'center' }]}>
            {row.map((n) => {
              const locked = n.state === 'locked';
              return (
                <Pressable
                  key={n.id}
                  accessibilityRole="button"
                  accessibilityLabel={locked ? `Compétence verrouillée — ${n.name}` : n.name}
                  accessibilityHint={locked ? 'Afficher les prérequis' : undefined}
                  accessibilityState={{ selected: n.state === 'acquired', disabled: false }}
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
                    {locked ? (
                      <View style={styles.lockBadge}>
                        <GameIcon id="skill_locked" size={16} accessibilityLabel="Compétence verrouillée" />
                      </View>
                    ) : null}
                    <Text style={styles.name} numberOfLines={2} ellipsizeMode="tail">
                      {n.name}
                      {n.state === 'acquired' ? ' ✓' : ''}
                    </Text>
                    <Text style={styles.cost}>
                      {skillKindLabelFr(n.kind)} · {n.cost} pt{n.cost > 1 ? 's' : ''}
                    </Text>
                  </View>
                </Pressable>
              );
            })}
          </View>
          {ri === 3 ? <Text style={[styles.rowHint, { marginTop: spacing.xs }]}>Ultime</Text> : null}
        </View>
      ))}
    </View>
  );
}