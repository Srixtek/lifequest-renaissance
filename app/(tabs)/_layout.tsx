import { Tabs } from 'expo-router';
import { Platform, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { GlobalRewardOverlay } from '@/src/design-system/GlobalRewardOverlay';
import {
  TabGoalsIcon,
  TabHomeIcon,
  TabJournalIcon,
  TabStatsIcon,
} from '@/src/design-system/icons';
import { spacing, useColors } from '@/src/design-system/theme';

const TAB_BASE_HEIGHT = 56;

export default function TabsLayout() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const bottomPad = Math.max(insets.bottom, Platform.OS === 'android' ? spacing.sm : 0);

  return (
    <View style={{ flex: 1 }}>
      <GlobalRewardOverlay />
      <Tabs
        screenOptions={{
          headerStyle: { backgroundColor: colors.bgElevated },
          headerTintColor: colors.ink,
          headerShadowVisible: false,
          tabBarStyle: {
            backgroundColor: colors.bgElevated,
            borderTopColor: colors.lineBright,
            borderTopWidth: 1,
            height: TAB_BASE_HEIGHT + bottomPad,
            paddingTop: spacing.xs,
            paddingBottom: bottomPad,
            elevation: 8,
          },
          tabBarActiveTintColor: colors.goldBright,
          tabBarInactiveTintColor: colors.muted,
          tabBarLabelStyle: { fontSize: 11, fontWeight: '700', marginTop: 2 },
          tabBarHideOnKeyboard: true,
        }}
      >
        <Tabs.Screen
          name="camp"
          options={{
            title: 'Accueil',
            headerShown: false,
            tabBarIcon: ({ focused }) => <TabHomeIcon focused={focused} />,
          }}
        />
        <Tabs.Screen
          name="habits"
          options={{
            title: 'Habitudes',
            headerShown: false,
            tabBarIcon: ({ focused }) => <TabGoalsIcon focused={focused} />,
          }}
        />
        <Tabs.Screen
          name="objectives"
          options={{
            title: 'Objectifs',
            headerShown: false,
            tabBarIcon: ({ focused }) => <TabGoalsIcon focused={focused} />,
          }}
        />
        <Tabs.Screen
          name="journal"
          options={{
            title: 'Journal',
            headerShown: false,
            tabBarIcon: ({ focused }) => <TabJournalIcon focused={focused} />,
          }}
        />
        <Tabs.Screen
          name="stats"
          options={{
            title: 'Bilan',
            headerShown: false,
            tabBarIcon: ({ focused }) => <TabStatsIcon focused={focused} />,
          }}
        />
        <Tabs.Screen name="goals" options={{ href: null }} />
        <Tabs.Screen name="adventure" options={{ href: null }} />
        <Tabs.Screen name="character" options={{ href: null }} />
        <Tabs.Screen name="index" options={{ href: null }} />
      </Tabs>
    </View>
  );
}