import { Text, View } from 'react-native';
import { Button } from '../ui';
import { spacing, typography, useThemedStyles } from '../theme';

export function UXEmptyState({
  title,
  hint,
  actionLabel,
  onAction,
}: {
  title: string;
  hint?: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  const styles = useThemedStyles((colors) => ({
    box: {
      marginTop: spacing.sm,
      padding: spacing.md,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: colors.line,
      backgroundColor: colors.card,
    },
    title: { ...typography.subtitle, color: colors.ink },
    hint: { ...typography.caption, color: colors.muted, marginTop: spacing.xs },
  }));

  return (
    <View style={styles.box}>
      <Text style={styles.title}>{title}</Text>
      {hint ? <Text style={styles.hint}>{hint}</Text> : null}
      {actionLabel && onAction ? (
        <View style={{ marginTop: spacing.sm }}>
          <Button label={actionLabel} variant="secondary" compact onPress={onAction} />
        </View>
      ) : null}
    </View>
  );
}

export function UXErrorState({
  title,
  message,
  onRetry,
  retrying,
}: {
  title: string;
  message: string;
  onRetry?: () => void;
  retrying?: boolean;
}) {
  const styles = useThemedStyles((colors) => ({
    box: {
      marginTop: spacing.sm,
      padding: spacing.md,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: colors.danger,
      backgroundColor: `${colors.danger}22`,
    },
    title: { ...typography.subtitle, color: colors.ink },
    message: { ...typography.body, color: colors.ember, marginTop: spacing.xs },
  }));

  return (
    <View style={styles.box} accessibilityRole="alert">
      <Text style={styles.title}>{title}</Text>
      <Text style={styles.message}>{message}</Text>
      {onRetry ? (
        <View style={{ marginTop: spacing.sm }}>
          <Button label="Réessayer" variant="secondary" compact disabled={retrying} onPress={onRetry} />
        </View>
      ) : null}
    </View>
  );
}