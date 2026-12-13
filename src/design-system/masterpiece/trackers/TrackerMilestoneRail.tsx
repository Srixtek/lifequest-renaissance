import { Text } from 'react-native';
import type { MilestoneRailNode } from '../../../domain/rules/abstinenceMilestone';
import { AbstinenceMilestoneRail } from '../../AbstinenceMilestoneRail';
import { spacing, typography, useThemedStyles } from '../../theme';
import { useMasterpieceSemanticTokens } from '../semanticTokens';

type Props = {
  nodes: MilestoneRailNode[];
  stepGold?: number;
  title?: string;
  onStepPress?: (step: number, state: MilestoneRailNode['state']) => void;
};

export function TrackerMilestoneRail({ nodes, stepGold = 0, title = 'Paliers', onStepPress }: Props) {
  const semantic = useMasterpieceSemanticTokens();
  const styles = useThemedStyles(() => ({
    title: {
      ...typography.caption,
      color: semantic.text.secondary,
      textAlign: 'center',
      marginTop: spacing.sm,
      marginBottom: spacing.xs,
    },
  }));

  if (nodes.length === 0) return null;

  return (
    <>
      <Text style={styles.title}>{title}</Text>
      <AbstinenceMilestoneRail nodes={nodes} stepGold={stepGold} onStepPress={onStepPress} />
    </>
  );
}