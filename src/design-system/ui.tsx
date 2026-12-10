import React from 'react';
import {
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
  type ScrollViewProps,
  type StyleProp,
  type TextInputProps,
  type ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { spacing, touchTarget, typography, useColors, useThemedStyles } from './theme';

export { touchTarget };


function useUiStyles() {
  return useThemedStyles((colors) => ({
    screen: {
      flex: 1,
      backgroundColor: colors.bg,
      paddingHorizontal: spacing.lg,
      paddingBottom: spacing.lg,
    },
    brand: { ...typography.brand, color: colors.ember },
    brandSub: { ...typography.caption, color: colors.muted, marginTop: 2 },
    title: { ...typography.title, color: colors.ink, marginBottom: spacing.sm },
    sectionTitle: {
      ...typography.title,
      color: colors.ink,
      marginTop: spacing.lg,
      marginBottom: spacing.sm,
      fontSize: 20,
    },
    sectionTitleAccent: { color: colors.gold },
    body: { ...typography.body, color: colors.ink },
    muted: { color: colors.muted },
    btn: {
      backgroundColor: colors.copper,
      paddingVertical: 15,
      paddingHorizontal: 20,
      borderRadius: 12,
      alignItems: 'center',
      marginTop: spacing.sm,
      minHeight: 48,
      justifyContent: 'center',
      borderWidth: 1,
      borderColor: colors.goldDim,
    },
    btnCompact: {
      paddingVertical: 10,
      paddingHorizontal: 14,
      minHeight: 44,
      marginTop: 0,
    },
    btnSecondary: {
      backgroundColor: colors.cardHighlight,
      borderColor: colors.emeraldDim,
    },
    btnGhost: {
      backgroundColor: 'transparent',
      borderColor: colors.line,
    },
    btnDanger: { backgroundColor: colors.danger, borderColor: colors.danger },
    btnNeutral: {
      backgroundColor: colors.mist,
      borderColor: colors.line,
    },
    btnDisabled: {
      opacity: 0.45,
      backgroundColor: colors.mist,
      borderColor: colors.line,
    },
    btnText: { color: colors.ink, fontWeight: '700', fontSize: 16 },
    btnTextSecondary: { color: colors.ink },
    btnTextGhost: { color: colors.muted },
    btnTextDanger: { color: colors.ink },
    btnTextNeutral: { color: colors.muted },
    link: {
      paddingVertical: spacing.sm,
      paddingHorizontal: spacing.xs,
      minHeight: 44,
      justifyContent: 'center',
    },
    linkText: { ...typography.body, color: colors.gold, fontWeight: '600', fontSize: 15 },
    input: {
      borderWidth: 1,
      borderColor: colors.lineBright,
      backgroundColor: colors.bgElevated,
      color: colors.ink,
      borderRadius: 12,
      paddingHorizontal: 14,
      paddingVertical: 12,
      marginTop: spacing.sm,
      fontSize: 16,
      minHeight: 48,
    },
    chip: {
      borderWidth: 1,
      borderColor: colors.line,
      paddingVertical: 11,
      paddingHorizontal: 14,
      borderRadius: 12,
      marginRight: 8,
      marginBottom: 8,
      minHeight: 44,
      justifyContent: 'center',
      flexGrow: 0,
      flexShrink: 1,
      maxWidth: '100%',
    },
    chipSelected: { backgroundColor: colors.mist, borderColor: colors.goldDim },
    chipText: { color: colors.muted },
    chipTextSelected: { color: colors.ink, fontWeight: '600' },
  }));
}

export function Screen({ children, style }: { children: React.ReactNode; style?: ViewStyle }) {
  const styles = useUiStyles();
  return (
    <View style={[styles.screen, style]} testID="lq-screen">
      {children}
    </View>
  );
}

type TabScrollViewProps = {
  children: React.ReactNode;
  /** Bloc fixe au-dessus du scroll (ex. en-tête de catégorie). */
  header?: React.ReactNode;
  /**
   * À true quand l’écran n’a pas de header natif (ex. Accueil).
   * Si un header natif Expo gère déjà la status bar, laisser false pour éviter double inset.
   */
  safeTop?: boolean;
  /** Le contenu gère son propre padding horizontal (ex. illustration pleine largeur). */
  flushHorizontal?: boolean;
  contentContainerStyle?: StyleProp<ViewStyle>;
  style?: StyleProp<ViewStyle>;
  scrollRef?: React.RefObject<{ scrollTo: (options: { y: number; animated?: boolean }) => void } | null>;
  /** testID du ScrollView (smoke émulateur — ex. habit-hub-scroll). */
  scrollTestID?: string;
} & Omit<ScrollViewProps, 'children' | 'contentContainerStyle' | 'style'>;

/** Onglets : inset haut fixe hors scroll (barre d’état) + marge bas pour la tab bar. */
export function TabScrollView({
  children,
  header,
  safeTop = false,
  flushHorizontal = false,
  contentContainerStyle,
  style,
  scrollRef,
  scrollTestID,
  ...scrollProps
}: TabScrollViewProps) {
  const insets = useSafeAreaInsets();
  const bottomPad = insets.bottom + spacing.xxl;

  const screenPad: ViewStyle = {
    paddingBottom: 0,
    ...(safeTop ? { paddingTop: insets.top } : null),
    ...(flushHorizontal ? { paddingHorizontal: 0 } : null),
  };

  return (
    <Screen style={screenPad}>
      {header}
      <ScrollView
        testID={scrollTestID}
        ref={scrollRef as never}
        style={[{ flex: 1 }, style]}
        contentContainerStyle={[
          {
            paddingBottom: bottomPad,
            paddingTop: safeTop ? spacing.xs : spacing.sm,
            paddingHorizontal: flushHorizontal ? spacing.lg : 0,
          },
          contentContainerStyle,
        ]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        {...scrollProps}
      >
        {children}
      </ScrollView>
    </Screen>
  );
}

export function BrandTitle({ subtitle }: { subtitle?: string }) {
  const styles = useUiStyles();
  return (
    <View style={{ marginBottom: spacing.md }}>
      <Text style={styles.brand}>LifeQuest</Text>
      <Text style={styles.brandSub}>Renaissance · Eloria</Text>
      {subtitle ? <Text style={styles.muted}>{subtitle}</Text> : null}
    </View>
  );
}

export function Title({ children, testID }: { children: React.ReactNode; testID?: string }) {
  const styles = useUiStyles();
  return (
    <Text style={styles.title} testID={testID}>
      {children}
    </Text>
  );
}

export function Body({
  children,
  muted,
  testID,
}: {
  children: React.ReactNode;
  muted?: boolean;
  testID?: string;
}) {
  const styles = useUiStyles();
  return (
    <Text testID={testID} style={[styles.body, muted && styles.muted]}>
      {children}
    </Text>
  );
}

export function SectionTitle({ children, accent }: { children: React.ReactNode; accent?: boolean }) {
  const styles = useUiStyles();
  return <Text style={[styles.sectionTitle, accent && styles.sectionTitleAccent]}>{children}</Text>;
}

export function Button({
  label,
  onPress,
  variant = 'primary',
  disabled,
  compact,
  testID,
  accessibilityLabel,
}: {
  label: string;
  onPress: () => void;
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger' | 'neutral';
  disabled?: boolean;
  compact?: boolean;
  testID?: string;
  accessibilityLabel?: string;
}) {
  const styles = useUiStyles();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      testID={testID}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.btn,
        compact && styles.btnCompact,
        variant === 'secondary' && styles.btnSecondary,
        variant === 'ghost' && styles.btnGhost,
        variant === 'danger' && styles.btnDanger,
        variant === 'neutral' && styles.btnNeutral,
        disabled && styles.btnDisabled,
        pressed && !disabled && { opacity: 0.88 },
      ]}
    >
      <Text
        style={[
          styles.btnText,
          variant === 'secondary' && styles.btnTextSecondary,
          variant === 'ghost' && styles.btnTextGhost,
          variant === 'danger' && styles.btnTextDanger,
          variant === 'neutral' && styles.btnTextNeutral,
        ]}
        numberOfLines={2}
        adjustsFontSizeToFit
        minimumFontScale={0.85}
      >
        {label}
      </Text>
    </Pressable>
  );
}

export function SecondaryLink({
  label,
  onPress,
}: {
  label: string;
  onPress: () => void;
}) {
  const styles = useUiStyles();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      style={({ pressed }) => [styles.link, pressed && { opacity: 0.85 }]}
    >
      <Text style={styles.linkText}>{label}</Text>
    </Pressable>
  );
}

function syncFieldTextFromNative(
  onChangeText: TextInputProps['onChangeText'],
  text: string | undefined,
): void {
  if (typeof text === 'string' && onChangeText) {
    onChangeText(text);
  }
}

type FieldProps = TextInputProps & { nativeInputRef?: React.Ref<React.ComponentRef<typeof TextInput>> };

export function Field({
  onChangeText,
  onBlur,
  onChange,
  onEndEditing,
  style,
  nativeInputRef,
  ...props
}: FieldProps) {
  const styles = useUiStyles();
  const colors = useColors();
  return (
    <TextInput
      ref={nativeInputRef}
      placeholderTextColor={colors.muted}
      {...props}
      onChangeText={onChangeText}
      onChange={(e) => {
        syncFieldTextFromNative(onChangeText, e.nativeEvent.text);
        onChange?.(e);
      }}
      onEndEditing={(e) => {
        syncFieldTextFromNative(onChangeText, e.nativeEvent.text);
        onEndEditing?.(e);
      }}
      onBlur={(e) => {
        syncFieldTextFromNative(onChangeText, (e.nativeEvent as { text?: string }).text);
        onBlur?.(e);
      }}
      style={[styles.input, style]}
    />
  );
}

export function Chip({
  label,
  leading,
  selected,
  onPress,
  accessibilityLabel,
}: {
  label: string;
  leading?: React.ReactNode;
  selected?: boolean;
  onPress: () => void;
  accessibilityLabel?: string;
}) {
  const styles = useUiStyles();
  return (
    <Pressable
      onPress={onPress}
      style={[styles.chip, selected && styles.chipSelected, leading ? { flexDirection: 'row', alignItems: 'center', gap: 6 } : null]}
      accessibilityRole="button"
      accessibilityState={{ selected }}
      accessibilityLabel={accessibilityLabel ?? label}
    >
      {leading}
      <Text
        style={[styles.chipText, selected && styles.chipTextSelected]}
        numberOfLines={2}
        adjustsFontSizeToFit
        minimumFontScale={0.9}
      >
        {label}
      </Text>
    </Pressable>
  );
}

