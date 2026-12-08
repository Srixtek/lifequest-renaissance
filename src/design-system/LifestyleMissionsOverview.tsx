import { useMemo, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { Chip, TabScrollView } from './ui';
import { TabWalletTitleBar } from './ux/TabWalletTitleBar';
import { spacing, typography, useThemedStyles } from './theme';
import { DailyQuestsBlock } from './DailyQuestsBlock';
import { PersonalQuestsBlock } from './PersonalQuestsBlock';
import { WeeklyQuestsBlock } from './WeeklyQuestsBlock';
import { OtherRenewableQuestsBlock } from './OtherRenewableQuestsBlock';
import { useAppStore } from '../state/appStore';
import type { DailyOpenRoute } from '../domain/services/dailyQuestNavigation';
import { useRouter } from 'expo-router';
import { HabitCategoryIcon } from './HabitCategoryIcon';
import { DAILY_HABIT_NAV_CATEGORIES } from '../data/content/habitCategories';
import type { HabitCategoryId } from '../domain/models/types';

type MissionFilter = 'all' | 'daily' | 'weekly' | 'personal' | 'other';

export function LifestyleMissionsOverview() {
  const styles = useThemedStyles((colors) => ({
    intro: { ...typography.caption, color: colors.muted, marginBottom: spacing.sm },
    chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs, marginBottom: spacing.md },
    catRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginBottom: spacing.md },
    catTile: {
      width: '30%',
      minHeight: 72,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: colors.line,
      padding: spacing.sm,
      alignItems: 'center',
      justifyContent: 'center',
    },
    catLabel: { ...typography.caption, color: colors.ink, marginTop: 4, textAlign: 'center' },
  }));
  const today = useAppStore((s) => s.today);
  const router = useRouter();
  const [filter, setFilter] = useState<MissionFilter>('all');

  const openDailyActivity = (route: DailyOpenRoute) => {
    if (route.kind === 'category') {
      router.push({ pathname: '/(tabs)/habits', params: { habitCategory: route.target } });
      return;
    }
    if (route.instanceId) {
      router.push({ pathname: '/(tabs)/objectives', params: { instanceId: route.instanceId } });
    }
  };

  const show = useMemo(
    () => ({
      daily: filter === 'all' || filter === 'daily',
      weekly: filter === 'all' || filter === 'weekly',
      personal: filter === 'all' || filter === 'personal',
      other: filter === 'all' || filter === 'other',
    }),
    [filter],
  );

  const jumpCategory = (id: HabitCategoryId) => {
    router.push({ pathname: '/(tabs)/habits', params: { habitCategory: id } });
  };

  return (
    <TabScrollView header={<TabWalletTitleBar title="Objectifs" />}>
      <Text style={styles.intro}>
        Missions quotidiennes, hebdomadaires et personnelles — cartes compactes et actions directes.
      </Text>
      <View style={styles.chipRow}>
        <Chip label="Tout" selected={filter === 'all'} onPress={() => setFilter('all')} />
        <Chip label="Quotidien" selected={filter === 'daily'} onPress={() => setFilter('daily')} />
        <Chip label="Hebdo" selected={filter === 'weekly'} onPress={() => setFilter('weekly')} />
        <Chip label="Personnel" selected={filter === 'personal'} onPress={() => setFilter('personal')} />
        <Chip label="Autres" selected={filter === 'other'} onPress={() => setFilter('other')} />
      </View>
      <View style={styles.catRow}>
        {DAILY_HABIT_NAV_CATEGORIES.map((c) => (
          <Pressable key={c.id} style={styles.catTile} onPress={() => jumpCategory(c.id)} accessibilityRole="button">
            <HabitCategoryIcon categoryId={c.id} size={22} color={c.color} />
            <Text style={styles.catLabel}>{c.label}</Text>
          </Pressable>
        ))}
      </View>
      {show.daily ? <DailyQuestsBlock onOpenActivity={openDailyActivity} /> : null}
      {show.personal ? <PersonalQuestsBlock /> : null}
      {show.weekly ? <WeeklyQuestsBlock onOpenActivity={openDailyActivity} today={today} /> : null}
      {show.other ? <OtherRenewableQuestsBlock /> : null}
    </TabScrollView>
  );
}