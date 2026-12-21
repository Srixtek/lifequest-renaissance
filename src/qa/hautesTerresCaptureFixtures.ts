import type { BilanHautesTerresSynth } from '../domain/services/bilanHautesTerresSynthService';
import type { HabitsWeekOverview } from '../domain/services/habitsWeekAggregateService';
import type { DailyQuestCard } from '../domain/services/dailyQuestService';
import type { RenewableQuestTemplate } from '../data/content/renewableQuestTemplates';

const tpl = (id: string, title: string, proof: RenewableQuestTemplate['proof']): RenewableQuestTemplate => ({
  id,
  category: 'habitudes',
  title,
  description: title,
  objective: title,
  rewardGold: 12,
  proof,
  difficulty: 'normal',
  durationLabel: 'Aujourd’hui',
  nextStep: 'Ouvrir',
});

function mockCard(
  title: string,
  state: DailyQuestCard['state'],
  proof: RenewableQuestTemplate['proof'],
): DailyQuestCard {
  return {
    offerId: `mock-${title}`,
    localDate: '2026-12-10',
    slotIndex: 0,
    template: tpl(`tpl-${title}`, title, proof),
    state,
    instanceId: state === 'offered' ? null : `inst-${title}`,
    progress: null,
    carriedOver: false,
    creditedGold: state === 'claimed' ? 10 : null,
    payout:
      state === 'ready'
        ? { legacy: false, baseGold: 7, baseEarned: true, bonusGold: 7, totalGold: 14 }
        : state === 'active'
          ? { legacy: false, baseGold: 6, baseEarned: false, bonusGold: 6, totalGold: 12 }
          : null,
    instruction: title,
    activityId: null,
    canReplace: state === 'offered',
  };
}

export const HT_CAPTURE_MISSION_CARDS: DailyQuestCard[] = [
  mockCard('20 min de marche active', 'active', 'sport_session'),
  mockCard('Appeler un proche', 'ready', 'proches_call'),
  mockCard('Journée sans alcool', 'claimed', 'alcohol_zero_day'),
];

export const HT_CAPTURE_HABITS_OVERVIEW: HabitsWeekOverview = {
  weekLabel: '9–15 déc.',
  weekDates: ['2026-12-09', '2026-12-10', '2026-12-11', '2026-12-12', '2026-12-13', '2026-12-14', '2026-12-15'],
  kpis: {
    activeDaysInWeek: 5,
    categoriesActiveToday: 3,
    peakCategoriesPerDay: 4,
  },
  rows: [
    {
      categoryId: 'sport',
      sparkValues: [1, 0, 1, 1, 0, 1, 1],
      activeDays: 5,
      weekTotal: 62,
      summaryLine: '62 min · 5 j. actifs',
    },
    {
      categoryId: 'proches',
      sparkValues: [0, 1, 0, 1, 1, 0, 1],
      activeDays: 4,
      weekTotal: 4,
      summaryLine: '4 appels · 4 j. actifs',
    },
    {
      categoryId: 'vape',
      sparkValues: [1, 1, 1, 1, 1, 1, 1],
      activeDays: 7,
      weekTotal: 0,
      summaryLine: '7 j. sans vape',
    },
    {
      categoryId: 'alcool',
      sparkValues: [1, 1, 0, 1, 1, 1, 1],
      activeDays: 6,
      weekTotal: 0,
      summaryLine: '6 j. sobres',
    },
    {
      categoryId: 'sans_ecran',
      sparkValues: [0, 0, 1, 1, 0, 1, 0],
      activeDays: 3,
      weekTotal: 180,
      summaryLine: '3 h · 3 j. actifs',
    },
    {
      categoryId: 'divers',
      sparkValues: [1, 0, 0, 1, 0, 0, 1],
      activeDays: 3,
      weekTotal: 3,
      summaryLine: '3 activités',
    },
  ],
};

export const HT_CAPTURE_BILAN_RECORDS: { label: string; value: string }[] = [
  { label: 'Marche / jour', value: '94 min' },
  { label: 'Sans écran / jour', value: '3 h 12' },
  { label: 'Série vape', value: '21 j' },
];

export const HT_CAPTURE_BILAN_SYNTH: BilanHautesTerresSynth = {
  activeDays: 52,
  deltaLabel: '+4 vs période préc.',
  maxStreakDays: 11,
  prevActiveDays: 48,
  histogram: [
    { label: 'L', value: 2 },
    { label: 'M', value: 4 },
    { label: 'M', value: 3 },
    { label: 'J', value: 5 },
    { label: 'V', value: 4 },
    { label: 'S', value: 2 },
    { label: 'D', value: 1 },
  ],
  regularity: [
    { categoryId: 'sport', label: 'Sport', color: '#5bb8a8', days: 34, periodDays: 90 },
    { categoryId: 'proches', label: 'Proches', color: '#c9a06c', days: 28, periodDays: 90 },
    { categoryId: 'vape', label: 'Vape', color: '#7a9eb8', days: 71, periodDays: 90 },
    { categoryId: 'alcool', label: 'Alcool', color: '#b87a9e', days: 63, periodDays: 90 },
    { categoryId: 'sans_ecran', label: 'Sans écran', color: '#8f9bb8', days: 22, periodDays: 90 },
    { categoryId: 'divers', label: 'Divers', color: '#9eb87a', days: 19, periodDays: 90 },
  ],
};