import { useMemo, useState } from 'react';
import { Text, View } from 'react-native';
import { Target, UserRound, Repeat } from 'lucide-react-native';
import { TabScrollView } from './ui';
import { TabWalletTitleBar } from './ux/TabWalletTitleBar';
import { spacing, typography } from './theme';
import { MasterpieceSectionHeader } from './masterpiece/MasterpieceSectionHeader';
import { MasterpieceCard } from './masterpiece/MasterpieceCard';
import { MasterpieceFilterChip } from './masterpiece/MasterpieceFilterChip';
import { useMasterpieceSemanticTokens, useMasterpieceThemedStyles } from './masterpiece/semanticTokens';
import { PERSONNEL_HABIT_CATEGORY } from '../data/content/habitCategories';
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
  const semantic = useMasterpieceSemanticTokens();
  const styles = useMasterpieceThemedStyles((colors, semantic) => ({
    intro: { ...typography.caption, color: semantic.text.secondary, marginBottom: spacing.sm },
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
        <MasterpieceFilterChip
          label="Missions"
          selected={section === 'missions'}
          onPress={() => setSection('missions')}
          testID="objectives-section-missions"
        />
        <MasterpieceFilterChip
          label="Mes objectifs"
          selected={section === 'personal'}
          onPress={() => setSection('personal')}
          testID="objectives-section-personal"
        />
        <MasterpieceFilterChip
          label="Routines"
          selected={section === 'routines'}
          onPress={() => setSection('routines')}
          testID="objectives-section-routines"
        />
      </View>

      {section === 'missions' ? (
        <>
          <MasterpieceSectionHeader title="Missions" subtitle="Quotidien, hebdo et renouvelables" icon={Target} />
          <View style={styles.chipRow}>
            <MasterpieceFilterChip label="Tout" selected={filter === 'all'} onPress={() => setFilter('all')} />
            <MasterpieceFilterChip label="Quotidien" selected={filter === 'daily'} onPress={() => setFilter('daily')} />
            <MasterpieceFilterChip label="Hebdo" selected={filter === 'weekly'} onPress={() => setFilter('weekly')} />
            <MasterpieceFilterChip label="Autres" selected={filter === 'other'} onPress={() => setFilter('other')} />
          </View>
          <MasterpieceCard accentBorderColor={semantic.accent.interactive}>
            {show.daily ? <DailyQuestsBlock onOpenActivity={openDailyActivity} /> : null}
            {show.weekly ? <WeeklyQuestsBlock onOpenActivity={openDailyActivity} today={today} /> : null}
            {show.other ? <OtherRenewableQuestsBlock /> : null}
          </MasterpieceCard>
        </>
      ) : null}

      {section === 'personal' ? (
        <>
          <MasterpieceSectionHeader title="Mes objectifs" subtitle="Engagements personnels" icon={UserRound} />
          <MasterpieceCard accentBorderColor={PERSONNEL_HABIT_CATEGORY.color}>
            <PersonalQuestsBlock />
          </MasterpieceCard>
        </>
      ) : null}

      {section === 'routines' ? (
        <>
          <MasterpieceSectionHeader title="Routines" subtitle="Étapes du jour" icon={Repeat} />
          <MasterpieceCard accentBorderColor={semantic.feedback.success}>
            <LifestyleRoutinesPanel />
          </MasterpieceCard>
        </>
      ) : null}
    </TabScrollView>
  );
}