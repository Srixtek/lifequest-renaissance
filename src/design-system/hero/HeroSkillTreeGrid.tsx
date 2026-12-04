import React, { useMemo } from 'react';
import { Pressable, Text, View } from 'react-native';
import { spacing, typography, useThemedStyles } from '../theme';
import type { HeroSkillBoard } from '../../domain/services/heroSkillService';
import { skillKindLabelFr, type SkillNodeKind } from '../../data/content/heroSkillTree';
import type { EloriaIconId } from '../gameIconRegistry';
import { GameIcon } from '../GameIcon';
import { pyramidRows } from './skillTreeLayout';
import {
  SKILL_NODE_WIDTH_PCT,
  SKILL_ULTIMATE_MARGIN_LEFT_PCT,
  SKILL_CONNECTOR_STEM_LEFT_PCT,
} from './skillTreeGridMetrics';

type Props = {
  board: HeroSkillBoard;
  onSelect: (nodeId: string) => void;
};

const NODE_MIN_H = 88;

function skillSemanticIcon(kind: SkillNodeKind, locked: boolean): EloriaIconId {
  if (locked) return 'skill_locked';
  switch (kind) {
    case 'ultimate':
      return 'filter_trinket';
    case 'specialization':
      return 'filter_hand';
    case 'upgrade':
      return 'filter_body';
    default:
      return 'filter_hand';
  }
}
const ROW_HINT_H = 18;
const CONNECTOR_H = 14;
const CONNECTOR_COLOR = 'rgba(212, 168, 67, 0.62)';

export function HeroSkillTreeGrid({ board, onSelect }: Props) {
  const styles = useThemedStyles((colors) => ({
    wrap: { marginTop: spacing.sm },
    connector: {
      alignSelf: 'center',
      width: 2,
      height: CONNECTOR_H,
      backgroundColor: CONNECTOR_COLOR,
      marginVertical: -1,
    },
    connectorRow: {
      flexDirection: 'row',
      justifyContent: 'space-evenly',
      marginVertical: 2,
      paddingHorizontal: '8%',
    },
    connectorBranch: { width: 2, height: CONNECTOR_H, backgroundColor: CONNECTOR_COLOR, marginTop: -1 },
    connectorForkBar: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      justifyContent: 'center',
      marginVertical: -1,
      height: CONNECTOR_H + 4,
      paddingHorizontal: '10%',
    },
    connectorForkStem: {
      width: 2,
      height: CONNECTOR_H,
      backgroundColor: CONNECTOR_COLOR,
    },
    connectorForkHoriz: {
      height: 2,
      flex: 1,
      marginTop: CONNECTOR_H - 1,
      backgroundColor: CONNECTOR_COLOR,
    },
    connectorUltimateStem: {
      position: 'absolute' as const,
      left: `${SKILL_CONNECTOR_STEM_LEFT_PCT}%`,
      marginLeft: -1,
      width: 2,
      height: CONNECTOR_H + 2,
      backgroundColor: CONNECTOR_COLOR,
      top: 0,
    },
    nodeUltimate: {
      width: `${SKILL_NODE_WIDTH_PCT}%`,
      alignSelf: 'flex-start',
      marginLeft: `${SKILL_ULTIMATE_MARGIN_LEFT_PCT}%`,
    },
    row: { flexDirection: 'row', flexWrap: 'nowrap', gap: spacing.sm, justifyContent: 'space-evenly', marginBottom: spacing.sm },
    node: {
      width: `${SKILL_NODE_WIDTH_PCT}%`,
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
          {ri > 0 && ri < 3 ? (
            <View style={styles.connector} accessibilityElementsHidden importantForAccessibility="no" />
          ) : null}
          {ri === 3 ? (
            <View accessibilityElementsHidden importantForAccessibility="no">
              <View style={styles.connector} />
              <View style={styles.connectorForkBar}>
                <View style={styles.connectorForkStem} />
                <View style={styles.connectorForkHoriz} />
                <View style={styles.connectorForkStem} />
              </View>
            </View>
          ) : null}
          {ri === 4 ? (
            <View style={{ position: 'relative', height: CONNECTOR_H + 2, marginVertical: -1 }} accessibilityElementsHidden importantForAccessibility="no">
              <View style={styles.connectorUltimateStem} />
            </View>
          ) : null}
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