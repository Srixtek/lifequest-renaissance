import { Text, View } from 'react-native';
import { spacing, typography, useThemedStyles } from '../theme';

type Variant = 'info' | 'success' | 'error';

type Props = {
  message: string;
  variant?: Variant;
  onDismiss?: () => void;
};

export function ToastBanner({ message, variant = 'info' }: Props) {
  const styles = useThemedStyles((colors) => ({
    wrap: {
      marginTop: spacing.sm,
      borderRadius: 10,
      borderWidth: 1,
      paddingVertical: spacing.sm,
      paddingHorizontal: spacing.md,
    },
    info: { borderColor: colors.lineBright, backgroundColor: colors.mist },
    success: { borderColor: colors.emeraldDim, backgroundColor: `${colors.emerald}22` },
    error: { borderColor: colors.danger, backgroundColor: `${colors.danger}33` },
    text: { ...typography.body, color: colors.ink, fontSize: 14 },
  }));

  const tone =
    variant === 'success' ? styles.success : variant === 'error' ? styles.error : styles.info;

  if (!message) return null;

  return (
    <View style={[styles.wrap, tone]} accessibilityRole="alert" accessibilityLiveRegion="polite">
      <Text style={styles.text}>{message}</Text>
    </View>
  );
}