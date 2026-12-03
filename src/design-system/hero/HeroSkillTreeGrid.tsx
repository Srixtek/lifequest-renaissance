import React, { useMemo } from 'react';
import { Pressable, Text, View } from 'react-native';
import { spacing, typography, useThemedStyles } from '../theme';
import type { HeroSkillBoard } from '../../domain/services/heroSkillService';
import { skillKindLabelFr, type SkillNodeKind } from '../../data/content/heroSkillTree';
import type { EloriaIconId } from '../gameIconRegistry';
import { GameIcon } from '../GameIcon';
import { pyramidRows } from './skillTreeLayout';

type Props = {
  board: HeroSkillBoard;
  onSelect: (nodeId: string) => void;
};

const NODE_MIN_H = 88;

function skillSemanticIcon(kind: SkillNodeKind, locked: boolean): EloriaIconId {
  if (locked) return 'skill_locked';
  switch (kind) {
    case 'ultimate':
      return 'zone_bastion';
    case 'specialization':
      return 'zone_campaign';
    case 'upgrade':
      return 'filter_body';
    default:
      return 'zone_training';
  }
}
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
    connectorForkBar: {
      flexDirection: 'row',
      alignItems: 'flex-end',
      justifyContent: 'center',
      marginVertical: 2,
      height: CONNECTOR_H + 2,
    },
    connectorForkStem: {
      width: 2,
      height: CONNECTOR_H,
      backgroundColor: 'rgba(212, 168, 67, 0.55)',
    },
    connectorForkHoriz: {
      height: 2,
      flex: 1,
      maxWidth: '44%',
      backgroundColor: 'rgba(212, 168, 67, 0.55)',
    },
    connectorUltimateStem: {
      alignSelf: 'flex-start',
      marginLeft: '19%',
      width: 2,
      height: CONNECTOR_H,
      backgroundColor: 'rgba(212, 168, 67, 0.55)',
      marginVertical: 2,
    },
    nodeUltimate: {
      width: '31%',
      alignSelf: 'flex-start',
      marginLeft: '19%',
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
            <View style={styles.connectorForkBar} accessibilityElementsHidden importantForAccessibility="no">
              <View style={styles.connectorForkStem} />
              <View style={styles.connectorForkHoriz} />
              <View style={styles.connectorForkStem} />
            </View>
          ) : null}
          {ri === 4 ? <View style={styles.connectorUltimateStem} accessibilityElementsHidden importantForAccessibility="no" /> : null}
          {ri === 3 ? <Text style={styles.rowHint}>Spécialisations</Text> : null}
          <View
            style={[
              styles.row,
              row.length === 1 && ri < 4 && { justifyContent: 'center' },
              row.length === 1 && ri === 4 && { justifyContent: 'flex-start' },
            ]}
          >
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
                    row.length === 1 && ri === 4 && styles.nodeUltimate,
                    row.length === 1 && ri < 4 && styles.nodeSolo,
                    n.state === 'locked' && styles.locked,
                    n.state === 'available' && styles.available,
                    n.state === 'acquired' && styles.acquired,
                  ]}
                  onPress={() => onSelect(n.id)}
                >
                  <View style={styles.nodeContent}>
                    <View style={styles.lockBadge}>
                      <GameIcon
                        id={skillSemanticIcon(n.kind, locked)}
                        size={18}
                        accessibilityLabel={locked ? 'Compétence verrouillée' : n.name}
                      />
                    </View>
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