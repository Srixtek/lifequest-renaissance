import type { ReactNode } from 'react';
import { Text, View } from 'react-native';
import { spacing, typography, useThemedStyles } from '../../theme';
import { useMasterpieceSemanticTokens } from '../semanticTokens';
import { MasterpieceCard } from '../MasterpieceCard';

type Props = {
  title: string;
  visible: boolean;
  onClose?: () => void;
  children: ReactNode;
  testID?: string;
};

/** Panneau compact d’actions avancées (M3) — pas de modal natif pour rester offline-simple. */
export function TrackerActionSheet({ title, visible, children, testID }: Props) {
  const semantic = useMasterpieceSemanticTokens();
  const styles = useThemedStyles(() => ({
    title: { ...typography.subtitle, color: semantic.text.primary, fontWeight: '700', marginBottom: spacing.sm },
  }));

  if (!visible) return null;

  return (
    <View testID={testID} style={{ marginTop: spacing.sm }}>
      <MasterpieceCard>
        <Text style={styles.title}>{title}</Text>
        {children}
      </MasterpieceCard>
    </View>
  );
}