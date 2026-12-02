import { Pressable, Text, View } from 'react-native';
import { Body } from '../ui';
import { TabWalletTitleBar } from './TabWalletTitleBar';
import { spacing, typography, useThemedStyles } from '../theme';

type Props = {
  title: string;
  onBack: () => void;
  subtitle?: string;
};

/** En-tête RPG universel : retour, titre, or et éclats (même ligne que les onglets). */
export function RpgScreenHeader({ title, onBack, subtitle }: Props) {
  const styles = useThemedStyles((colors) => ({
    back: {
      minWidth: 48,
      minHeight: 48,
      alignItems: 'center',
      justifyContent: 'center',
      marginRight: -spacing.xs,
    },
    chevron: { ...typography.subtitle, color: colors.ink, fontSize: 28, lineHeight: 32, fontWeight: '600' },
  }));

  return (
    <View style={{ marginBottom: spacing.sm }}>
      <TabWalletTitleBar
        title={title}
        leading={
          <Pressable
            onPress={onBack}
            accessibilityRole="button"
            accessibilityLabel="Retour"
            style={styles.back}
            hitSlop={8}
          >
            <Text style={styles.chevron}>‹</Text>
          </Pressable>
        }
      />
      {subtitle ? <Body muted>{subtitle}</Body> : null}
    </View>
  );
}