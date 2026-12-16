import { Pressable, Text } from 'react-native';
import { spacing, typography, useThemedStyles } from '../theme';
import { useMasterpieceSemanticTokens } from './semanticTokens';
import { masterpieceElevation } from './tokens';

type Props = {
  label: string;
  selected?: boolean;
  onPress: () => void;
  testID?: string;
};

export function MasterpieceFilterChip({ label, selected, onPress, testID }: Props) {
  const semantic = useMasterpieceSemanticTokens();
  const styles = useThemedStyles(() => ({
    chip: {
      paddingHorizontal: spacing.md,
      paddingVertical: spacing.xs,
      borderRadius: masterpieceElevation.chipRadius,
      borderWidth: 1,
      borderColor: selected ? semantic.border.focus : semantic.border.subtle,
      backgroundColor: selected ? semantic.surface.inset : semantic.surface.card,
    },
    label: {
      ...typography.caption,
      fontWeight: '700' as const,
      color: selected ? semantic.accent.brand : semantic.text.secondary,
    },
  }));

  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityState={{ selected: !!selected }}
      onPress={onPress}
      style={({ pressed }) => [styles.chip, pressed && { opacity: 0.9 }]}
    >
      <Text style={styles.label}>{label}</Text>
    </Pressable>
  );
}