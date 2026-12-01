import React from 'react';
import { Modal, Pressable, ScrollView, Text, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button } from '../ui';
import { spacing, typography, useThemedStyles } from '../theme';
import { MIN_TOUCH_DP } from './touch';

type Action = {
  label: string;
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger';
  disabled?: boolean;
  onPress: () => void;
};

type Props = {
  visible: boolean;
  title: string;
  subtitle?: string;
  onClose: () => void;
  children?: React.ReactNode;
  actions?: Action[];
};

export function DetailSheet({ visible, title, subtitle, onClose, children, actions }: Props) {
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const styles = useThemedStyles((colors) => ({
    backdrop: {
      flex: 1,
      backgroundColor: 'rgba(0,0,0,0.55)',
      justifyContent: 'flex-end',
    },
    sheet: {
      maxHeight: height * 0.78,
      backgroundColor: colors.bgElevated,
      borderTopLeftRadius: 16,
      borderTopRightRadius: 16,
      borderWidth: 1,
      borderColor: colors.lineBright,
      paddingHorizontal: spacing.lg,
      paddingTop: spacing.md,
      paddingBottom: insets.bottom + spacing.md,
    },
    body: { flexGrow: 1, flexShrink: 1, minHeight: 0 },
    scroll: { flexGrow: 0, flexShrink: 1 },
    handle: {
      alignSelf: 'center',
      width: 40,
      height: 4,
      borderRadius: 2,
      backgroundColor: colors.line,
      marginBottom: spacing.sm,
    },
    title: { ...typography.title, color: colors.ink, fontSize: 20 },
    subtitle: { ...typography.caption, color: colors.muted, marginTop: 4, marginBottom: spacing.sm },
    actions: { gap: spacing.xs, marginTop: spacing.md },
    closeHit: { minHeight: MIN_TOUCH_DP, justifyContent: 'center', alignSelf: 'flex-end', paddingHorizontal: spacing.xs },
    closeText: { ...typography.body, color: colors.gold, fontWeight: '700' },
  }));

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose} accessibilityRole="button" accessibilityLabel="Fermer">
        <Pressable style={[styles.sheet, { maxHeight: height * 0.78 }]} onPress={(e) => e.stopPropagation()}>
          <View style={styles.handle} />
          <Pressable onPress={onClose} style={styles.closeHit} accessibilityRole="button" accessibilityLabel="Fermer la fiche">
            <Text style={styles.closeText}>Fermer</Text>
          </Pressable>
          <Text style={styles.title}>{title}</Text>
          {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
          <View style={styles.body}>
            <ScrollView
              style={styles.scroll}
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator
              nestedScrollEnabled
            >
              {children}
              {actions && actions.length > 0 ? (
                <View style={styles.actions}>
                  {actions.map((a) => (
                    <Button
                      key={a.label}
                      label={a.label}
                      variant={a.variant ?? 'primary'}
                      disabled={a.disabled}
                      compact
                      onPress={a.onPress}
                    />
                  ))}
                </View>
              ) : null}
            </ScrollView>
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}