import { Pressable, Text, View } from 'react-native';
import { spacing, typography, useThemedStyles } from '../../theme';
import { useMasterpieceSemanticTokens } from '../semanticTokens';

type Props = {
  title: string;
  meta?: string;
  muted?: boolean;
  onPress?: () => void;
  testID?: string;
};

export function TrackerHistoryRow({ title, meta, muted, onPress, testID }: Props) {
  const semantic = useMasterpieceSemanticTokens();
  const styles = useThemedStyles(() => ({
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingVertical: spacing.xs,
      borderBottomWidth: 1,
      borderBottomColor: semantic.border.subtle,
      gap: spacing.sm,
    },
    title: {
      ...typography.caption,
      color: muted ? semantic.text.secondary : semantic.text.primary,
      flex: 1,
      textDecorationLine: muted ? 'line-through' : 'none',
    },
    meta: { ...typography.caption, color: semantic.text.secondary, fontSize: 10 },
  }));

  const inner = (
    <>
      <Text style={styles.title} numberOfLines={2}>
        {title}
      </Text>
      {meta ? (
        <Text style={styles.meta} numberOfLines={1}>
          {meta}
        </Text>
      ) : null}
    </>
  );

  if (onPress) {
    return (
      <Pressable testID={testID} onPress={onPress} style={({ pressed }) => [styles.row, pressed && { opacity: 0.85 }]}>
        {inner}
      </Pressable>
    );
  }

  return (
    <View style={styles.row} testID={testID}>
      {inner}
    </View>
  );
}