import { View } from 'react-native';
import { Body, SecondaryLink } from '../ui';
import { TabWalletTitleBar } from './TabWalletTitleBar';
import { spacing } from '../theme';

type Props = {
  title: string;
  onBack: () => void;
  subtitle?: string;
};

/** En-tête RPG universel : retour, titre, or et éclats (même ligne que les onglets). */
export function RpgScreenHeader({ title, onBack, subtitle }: Props) {
  return (
    <View style={{ marginBottom: spacing.sm }}>
      <TabWalletTitleBar
        title={title}
        leading={<SecondaryLink label="Retour" onPress={onBack} />}
      />
      {subtitle ? <Body muted>{subtitle}</Body> : null}
    </View>
  );
}