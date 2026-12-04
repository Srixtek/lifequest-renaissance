import React, { useCallback, useEffect, useState } from 'react';
import { Text, View } from 'react-native';
import { ForestScene } from '../design-system/ForestScene';
import { CampChronoSummaries } from '../design-system/CampChronoSummaries';
import { Body, Chip } from '../design-system/ui';
import { spacing, typography } from '../design-system/theme';
import { HABIT_CATEGORIES } from '../data/content/habitCategories';
import { HabitCategoryIcon } from '../design-system/HabitCategoryIcon';
import { DailyQuestsBlock } from '../design-system/DailyQuestsBlock';
import { WeeklyQuestsBlock } from '../design-system/WeeklyQuestsBlock';
import { OtherRenewableQuestsBlock } from '../design-system/OtherRenewableQuestsBlock';
import { ForgeEquipmentPanel } from '../design-system/ForgeEquipmentPanel';
import { BilanRecordGrid } from '../design-system/BilanRecordGrid';
import { MonthlyCalendar } from '../design-system/MonthlyCalendar';
import { getDb } from '../data/db/client';
import { getBilanRecords, type BilanRecordLine } from '../domain/services/bilanAdvancedService';
import { getMonthDayVisuals, type BilanMonthDay } from '../domain/services/bilanAnalyticsService';
import { useAppStore } from '../state/appStore';
import { VISUAL_QA_SCREEN_ORDER, type VisualQaScreenId } from './visualFixtures';
import { VISUAL_DAILY_HARNESS_SCREENS, VisualQaDailyPanels } from './VisualQaDailyPanels';

function fixtureTestId(screen: VisualQaScreenId): string {
  const fx = VISUAL_QA_SCREEN_ORDER.find((s) => s.id === screen)?.fixture ?? 'X';
  return `visual-qa-fixture-${fx}`;
}

const NOOP_ASYNC = async () => undefined;

type Props = {
  screen: VisualQaScreenId;
};

export function VisualQaProdPanels({ screen }: Props) {
  if (VISUAL_DAILY_HARNESS_SCREENS.includes(screen)) {
    return <VisualQaDailyPanels screen={screen} />;
  }
  const profile = useAppStore((s) => s.profile);
  const [bilanRecords, setBilanRecords] = useState<BilanRecordLine[]>([]);
  const [monthDays, setMonthDays] = useState<BilanMonthDay[]>([]);

  const loadBilan = useCallback(async () => {
    const db = await getDb();
    const opts = {
      timeZone: profile?.timezone ?? 'Europe/Paris',
      dayStartHour: profile?.dayStartHour ?? 4,
      now: new Date('2026-12-02T12:00:00.000Z'),
    };
    const recs = await getBilanRecords(db, 'sport', '30d', '2026-12-02', opts);
    setBilanRecords(recs.slice(0, 8));
    const days = await getMonthDayVisuals(db, 2026, 12, 'sport', opts);
    setMonthDays(days);
  }, [profile?.dayStartHour, profile?.timezone]);

  useEffect(() => {
    if (screen === 'bilan') void loadBilan();
  }, [loadBilan, screen]);

  switch (screen) {
    case 'home':
      return (
        <View testID={fixtureTestId('home')} accessibilityLabel="Fixture A">
          <ForestScene />
          <Text style={{ ...typography.title, marginTop: spacing.sm }}>{profile?.pseudo ?? 'Campement'}</Text>
          <Body muted>Composants production — CampChronoSummaries + forêt.</Body>
          <CampChronoSummaries />
        </View>
      );
    case 'habits':
      return (
        <View testID={fixtureTestId('habits')} accessibilityLabel="Fixture F">
          <Text style={typography.title}>Habitudes</Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginTop: spacing.sm }}>
            {HABIT_CATEGORIES.map((c) => (
              <View key={c.id} style={{ alignItems: 'center', gap: 4 }}>
                <HabitCategoryIcon categoryId={c.id} size={40} />
                <Chip label={c.label} selected={c.id === 'vape'} onPress={() => undefined} />
              </View>
            ))}
          </View>
        </View>
      );
    case 'missions':
      return (
        <View testID={fixtureTestId('missions')} accessibilityLabel="Fixture G">
          <DailyQuestsBlock onOpenActivity={() => undefined} />
          <WeeklyQuestsBlock onOpenActivity={() => undefined} today="2026-12-02" />
          <OtherRenewableQuestsBlock />
        </View>
      );
    case 'chronos':
      return (
        <View testID={fixtureTestId('chronos')} accessibilityLabel="Fixture H">
          <Text style={typography.title}>Chronos actifs</Text>
          <CampChronoSummaries />
        </View>
      );
    case 'bilan':
      return (
        <View testID={fixtureTestId('bilan')} accessibilityLabel="Fixture J3">
          <Text style={typography.title}>Bilan — production</Text>
          <View testID="visual-qa-marker-bilan-grid">
            <BilanRecordGrid records={bilanRecords} categoryLabel="Sport" />
          </View>
          <MonthlyCalendar
            year={2026}
            month={12}
            today="2026-12-02"
            selectedDate="2026-12-02"
            days={monthDays}
            onSelectDate={() => undefined}
            onMonthChange={() => undefined}
          />
        </View>
      );
    case 'forge':
      return (
        <View style={{ minHeight: 900 }} testID="visual-qa-fixture-D">
          <ForgeEquipmentPanel busy={false} onMessage={() => undefined} onRefresh={NOOP_ASYNC} />
          <View testID="visual-qa-marker-forge-bottom" style={{ marginTop: spacing.xl, paddingBottom: spacing.xxl }}>
            <Text style={typography.caption}>Pied forge — repère scroll QA</Text>
          </View>
        </View>
      );
    default:
      return null;
  }
}