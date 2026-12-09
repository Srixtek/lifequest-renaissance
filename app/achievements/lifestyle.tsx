import { useRouter } from 'expo-router';
import { Pressable, Text } from 'react-native';
import { TabScrollView } from '@/src/design-system/ui';
import { TabWalletTitleBar } from '@/src/design-system/ux/TabWalletTitleBar';
import { LifestyleAchievementFamiliesPanel } from '@/src/design-system/LifestyleAchievementFamiliesPanel';
import { spacing, typography, useThemedStyles } from '@/src/design-system/theme';

export default function LifestyleAchievementsScreen() {
  const router = useRouter();
  const styles = useThemedStyles((colors) => ({
    back: { ...typography.caption, color: colors.ember, fontWeight: '700', marginRight: spacing.sm },
  }));

  return (
    <TabScrollView
      header={
        <TabWalletTitleBar
          title="Succès"
          leading={
            <Pressable accessibilityRole="button" onPress={() => router.back()}>
              <Text style={styles.back}>←</Text>
            </Pressable>
          }
        />
      }
    >
      <LifestyleAchievementFamiliesPanel />
    </TabScrollView>
  );
}