import { useMemo, useState } from 'react';
import { Text, View } from 'react-native';
import { Target, UserRound, Repeat } from 'lucide-react-native';
import { Chip, TabScrollView } from './ui';
import { TabWalletTitleBar } from './ux/TabWalletTitleBar';
import { spacing, typography, useThemedStyles } from './theme';
import { MasterpieceSectionHeader } from './masterpiece/MasterpieceSectionHeader';
import { MasterpieceCard } from './masterpiece/MasterpieceCard';
import { DailyQuestsBlock } from './DailyQuestsBlock';
import { PersonalQuestsBlock } from './PersonalQuestsBlock';
import { WeeklyQuestsBlock } from './WeeklyQuestsBlock';
import { OtherRenewableQuestsBlock } from './OtherRenewableQuestsBlock';
import { LifestyleRoutinesPanel } from './LifestyleRoutinesPanel';
import { useAppStore } from '../state/appStore';
import type { DailyOpenRoute } from '../domain/services/dailyQuestNavigation';
import { useRouter } from 'expo-router';

type ObjectivesSection = 'missions' | 'personal' | 'routines';
type MissionFilter = 'all' | 'daily' | 'weekly' | 'other';

export function LifestyleMissionsOverview() {
  const styles = useThemedStyles((colors) => ({
    intro: { ...typography.caption, color: colors.muted, marginBottom: spacing.sm },
    sectionRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs, marginBottom: spacing.md },
    chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs, marginBottom: spacing.md },
    sectionTitle: { ...typography.subtitle, color: colors.ink, marginBottom: spacing.xs },
  }));
  const today = useAppStore((s) => s.today);
  const router = useRouter();
  const [section, setSection] = useState<ObjectivesSection>('missions');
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
      other: filter === 'all' || filter === 'other',
    }),
    [filter],
  );

  return (
    <TabScrollView header={<TabWalletTitleBar title="Objectifs" />}>
      <Text style={styles.intro}>
        Missions, objectifs personnels et routines — cartes compactes. Les habitudes se gèrent dans l’onglet Habitudes.
      </Text>
      <View style={styles.sectionRow}>
        <Chip label="Missions" selected={section === 'missions'} onPress={() => setSection('missions')} />
        <Chip label="Mes objectifs" selected={section === 'personal'} onPress={() => setSection('personal')} />
        <Chip label="Routines" selected={section === 'routines'} onPress={() => setSection('routines')} />
      </View>

      {section === 'missions' ? (
        <>
          <MasterpieceSectionHeader title="Missions" subtitle="Quotidien, hebdo et renouvelables" icon={Target} />
          <View style={styles.chipRow}>
            <Chip label="Tout" selected={filter === 'all'} onPress={() => setFilter('all')} />
            <Chip label="Quotidien" selected={filter === 'daily'} onPress={() => setFilter('daily')} />
            <Chip label="Hebdo" selected={filter === 'weekly'} onPress={() => setFilter('weekly')} />
            <Chip label="Autres" selected={filter === 'other'} onPress={() => setFilter('other')} />
          </View>
          <MasterpieceCard>
            {show.daily ? <DailyQuestsBlock onOpenActivity={openDailyActivity} /> : null}
            {show.weekly ? <WeeklyQuestsBlock onOpenActivity={openDailyActivity} today={today} /> : null}
            {show.other ? <OtherRenewableQuestsBlock /> : null}
          </MasterpieceCard>
        </>
      ) : null}

      {section === 'personal' ? (
        <>
          <MasterpieceSectionHeader title="Mes objectifs" subtitle="Engagements personnels" icon={UserRound} />
          <MasterpieceCard>
            <PersonalQuestsBlock />
          </MasterpieceCard>
        </>
      ) : null}

      {section === 'routines' ? (
        <>
          <MasterpieceSectionHeader title="Routines" subtitle="Étapes du jour" icon={Repeat} />
          <MasterpieceCard>
            <LifestyleRoutinesPanel />
          </MasterpieceCard>
        </>
      ) : null}
    </TabScrollView>
  );
}