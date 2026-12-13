import { View } from 'react-native';
import { spacing } from '../../theme';
import { Button } from '../../ui';

type Action = {
  id: string;
  label: string;
  variant?: 'primary' | 'secondary' | 'neutral' | 'ghost';
  disabled?: boolean;
  onPress: () => void;
};

type Props = {
  actions: Action[];
  testID?: string;
};

export function TrackerPrimaryAction({ actions, testID }: Props) {
  return (
    <View
      testID={testID}
      style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginTop: spacing.sm }}
    >
      {actions.map((a) => (
        <View key={a.id} style={{ flex: actions.length <= 2 ? 1 : undefined, minWidth: actions.length > 2 ? '46%' : undefined }}>
          <Button
            label={a.label}
            variant={a.variant ?? 'primary'}
            compact={actions.length > 2}
            onPress={a.onPress}
            disabled={a.disabled}
          />
        </View>
      ))}
    </View>
  );
}