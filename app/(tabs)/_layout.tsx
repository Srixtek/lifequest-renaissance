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
import { LIFESTYLE_PRODUCT } from '@/src/config/lifestyleProduct';

const TAB_BASE_HEIGHT = 56;
const TAB_BASE_HEIGHT_NOCTURNE = 49;

export default function TabsLayout() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const bottomPad = Math.max(insets.bottom, Platform.OS === 'android' ? spacing.sm : 0);
  const nocturneTab = LIFESTYLE_PRODUCT;

  return (
    <View style={{ flex: 1 }}>
      <GlobalRewardOverlay />
      <Tabs
        screenOptions={{
          headerStyle: { backgroundColor: colors.bgElevated },
          headerTintColor: colors.ink,
          headerShadowVisible: false,
          tabBarStyle: {
            backgroundColor: nocturneTab ? '#0e2026' : colors.bgElevated,
            borderTopColor: nocturneTab ? '#ffffff13' : colors.lineBright,
            borderTopWidth: 1,
            height: (nocturneTab ? TAB_BASE_HEIGHT_NOCTURNE : TAB_BASE_HEIGHT) + bottomPad,
            paddingTop: nocturneTab ? 8 : spacing.xs,
            paddingBottom: Math.max(bottomPad, nocturneTab ? 9 : 0),
            elevation: 8,
          },
          tabBarActiveTintColor: nocturneTab ? '#f6d395' : colors.goldBright,
          tabBarInactiveTintColor: nocturneTab ? '#a4b9b8' : colors.muted,
          tabBarLabelStyle: { fontSize: 11, fontWeight: nocturneTab ? '600' : '700', marginTop: 2 },
          tabBarHideOnKeyboard: true,
        }}
      >
        <Tabs.Screen
          name="camp"
          options={{
            title: 'Accueil',
            headerShown: false,
            tabBarButtonTestID: 'tab-camp',
            tabBarIcon: ({ focused }) => <TabHomeIcon focused={focused} />,
          }}
        />
        <Tabs.Screen
          name="habits"
          options={{
            title: 'Habitudes',
            headerShown: false,
            tabBarButtonTestID: 'tab-habits',
            tabBarIcon: ({ focused }) => <TabGoalsIcon focused={focused} />,
          }}
        />
        <Tabs.Screen
          name="objectives"
          options={{
            title: 'Objectifs',
            headerShown: false,
            tabBarButtonTestID: 'tab-objectives',
            tabBarIcon: ({ focused }) => <TabGoalsIcon focused={focused} />,
          }}
        />
        <Tabs.Screen
          name="journal"
          options={{
            title: 'Journal',
            headerShown: false,
            tabBarButtonTestID: 'tab-journal',
            tabBarIcon: ({ focused }) => <TabJournalIcon focused={focused} />,
          }}
        />
        <Tabs.Screen
          name="stats"
          options={{
            title: 'Bilan',
            headerShown: false,
            tabBarButtonTestID: 'tab-stats',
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