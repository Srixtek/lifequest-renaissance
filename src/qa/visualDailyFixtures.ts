/**
 * Fixtures statiques V1-10I-A — écrans quotidiens (harness Vite, pas lifequest.db).
 */
import type { BilanMonthDay } from '../domain/services/bilanAnalyticsService';
import type { BilanRecordLine } from '../domain/services/bilanAdvancedService';
import type { ChartPoint } from '../design-system/BilanCharts';
import type { AbstinenceChronoKind } from '../design-system/AbstinenceChronoPanel';

export const VISUAL_DAILY_TODAY = '2026-12-02';

export const fixtureMonthDays = (accent: BilanMonthDay['visual'][] = ['success', 'partial', 'unknown', 'fail', 'neutral']): BilanMonthDay[] => {
  const out: BilanMonthDay[] = [];
  for (let d = 1; d <= 31; d++) {
    const localDate = `2026-12-${String(d).padStart(2, '0')}`;
    if (d > 31) break;
    const visual =
      d > 15
        ? 'future'
        : localDate === VISUAL_DAILY_TODAY
          ? 'success'
          : accent[(d - 1) % accent.length]!;
    out.push({ localDate, visual });
  }
  return out;
};

export function fixtureAbstinenceChrono(kind: AbstinenceChronoKind, active = true) {
  return {
    kind,
    active,
    timerHms: active ? '06:24:15' : '00:00:00',
    elapsedSec: active ? 6 * 3600 + 24 * 60 + 15 : 0,
    recordShown: 18 * 3600,
    recordDefinitive: 24 * 3600,
    clockAnomaly: false,
    next: active
      ? { label: 'Palier 12 h', remainingSec: 5 * 3600 + 35 * 60 + 45, progress: 0.52 }
      : null,
    stepGold: 4,
    stepsPending: active ? 2 : 0,
    creditableNow: active ? 8 : 0,
    busy: false,
    msg: null as string | null,
    onStart: () => undefined,
    startLabel: active ? 'En cours' : 'Démarrer',
    onMilestonePress: () => undefined,
    claimedByStep: active ? new Map([[1, 1]]) : undefined,
    onClaimAll: () => undefined,
  };
}

export const FIXTURE_BILAN_OVERVIEW_KPIS = [
  { categoryId: 'vape' as const, label: 'Vape', value: '4 h 12', metricLabel: 'abstinence moy.', color: '#C75C5C' },
  { categoryId: 'alcool' as const, label: 'Alcool', value: '0,4 g', metricLabel: 'pur / jour moy.', color: '#4F86C6' },
  { categoryId: 'sport' as const, label: 'Sport', value: '42 min', metricLabel: 'mouvement moy.', color: '#4DAF6A' },
  { categoryId: 'proches' as const, label: 'Proches', value: '3', metricLabel: 'contacts période', color: '#9A74C9' },
  { categoryId: 'sans_ecran' as const, label: 'Sans écran', value: '5 h 30', metricLabel: 'focus cumulé', color: '#D69A3C' },
  { categoryId: 'divers' as const, label: 'Divers', value: '6', metricLabel: 'actions', color: '#8FA89F' },
  { categoryId: 'personnel' as const, label: 'Personnel', value: '2', metricLabel: 'suivis', color: '#7F8FA3' },
];

export const FIXTURE_SPORT_KPIS = [
  { label: 'Minutes actives (période)', value: '8 h 20' },
  { label: 'Marche libre', value: '3 sessions' },
  { label: 'Distance déclarée', value: '12,4 km' },
  { label: 'Jours avec mouvement', value: '18 / 30' },
];

export const FIXTURE_ALCOOL_KPIS = [
  { label: 'Alcool pur (période)', value: '6,2 g' },
  { label: 'Verres déclarés', value: '4' },
  { label: 'Abstinence chrono', value: '2 j 4 h' },
  { label: 'Jours à zéro explicite', value: '22 / 30' },
];

export const FIXTURE_BILAN_RECORDS_SPORT: BilanRecordLine[] = [
  { label: 'Plus longue marche', value: '1 h 05', scope: 'historique' },
  { label: 'Plus grande distance', value: '8,2 km', scope: 'periode' },
];

export const FIXTURE_BILAN_RECORDS_ALCOOL: BilanRecordLine[] = [
  { label: 'Plus longue abstinence', value: '4 j 6 h', scope: 'historique' },
  { label: 'Jour le plus chargé', value: '1,2 g', scope: 'periode' },
];

export const FIXTURE_EVOLUTION_SPORT: ChartPoint[] = [
  { label: '25/11', value: 25 },
  { label: '02/12', value: 42 },
  { label: '09/12', value: null },
];

export const FIXTURE_EVOLUTION_ALCOOL: ChartPoint[] = [
  { label: '25/11', value: 0 },
  { label: '02/12', value: 0.4 },
  { label: '09/12', value: 0 },
];

export const FIXTURE_MISSION_CARDS = [
  {
    title: 'Appeler un proche',
    state: 'ready' as const,
    instruction: 'Une vraie conversation, pas un SMS.',
    progress: 'Prête à réclamer',
    reward: '+6 or',
  },
  {
    title: '20 min de marche',
    state: 'active' as const,
    instruction: 'Dehors si possible.',
    progress: '12 / 20 min',
    reward: 'jusqu’à +4 or',
  },
  {
    title: 'Respiration calme',
    state: 'offered' as const,
    instruction: '3 cycles lents.',
    progress: null,
    reward: 'jusqu’à +3 or',
  },
];

export const FIXTURE_TRACKER_DAY_LINES = {
  sport: [
    { primary: 'Marche libre — 35 min', secondary: '08:12 → 08:47' },
    { primary: 'Journal — course', secondary: '5,2 km · 28 min' },
  ],
  alcool: [
    { primary: 'Bière 25 cl — 5 %', secondary: '19:40 · 0,4 g pur' },
    { primary: 'Abstinence — palier 6 h réclamé', secondary: '+4 or' },
  ],
  vape: [
    { primary: 'Chrono actif', secondary: 'depuis 06:24' },
    { primary: 'Envie déclarée', secondary: '12:05 — format court' },
  ],
};