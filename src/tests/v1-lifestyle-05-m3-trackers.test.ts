import fs from 'fs';
import path from 'path';
import { nodeSqliteAvailable, openNodeSqliteDb } from './helpers/nodeSqliteDb';
import * as dbClient from '../data/db/client';

const run = process.env.JEST_LIFESTYLE_PRODUCT === '1';
const describeIf = run ? describe : describe.skip;

const TRACKERS: { file: string; experienceTestId: string; category: string }[] = [
  { file: '../design-system/VapeTracker.tsx', experienceTestId: 'habit-tracker-vape-experience', category: 'vape' },
  { file: '../design-system/PornTracker.tsx', experienceTestId: 'habit-tracker-porn-experience', category: 'porn' },
  { file: '../design-system/AlcoholTracker.tsx', experienceTestId: 'habit-tracker-alcool-experience', category: 'alcool' },
  { file: '../design-system/SportTracker.tsx', experienceTestId: 'habit-tracker-sport-experience', category: 'sport' },
  { file: '../design-system/ProchesTracker.tsx', experienceTestId: 'habit-tracker-proches-experience', category: 'proches' },
  { file: '../design-system/ScreenFreeTracker.tsx', experienceTestId: 'habit-tracker-sans_ecran-experience', category: 'sans_ecran' },
  { file: '../design-system/DiversTracker.tsx', experienceTestId: 'habit-tracker-divers-experience', category: 'divers' },
];

const DS_COMPONENTS = [
  'TrackerHero.tsx',
  'TrackerMetric.tsx',
  'TrackerTimerRing.tsx',
  'TrackerMilestoneRail.tsx',
  'TrackerPrimaryAction.tsx',
  'TrackerHistoryRow.tsx',
  'TrackerCalendarPreview.tsx',
  'TrackerRecordCard.tsx',
  'TrackerProgressSummary.tsx',
  'TrackerActionSheet.tsx',
  'AbstinenceTrackerExperience.tsx',
  'AlcoholLifestyleHeader.tsx',
];

describeIf('LIFESTYLE 05 M3 — refonte intérieure 7 trackers', () => {
  test('design system MASTERPIECE trackers — composants lot A', () => {
    const dir = path.join(__dirname, '../design-system/masterpiece/trackers');
    for (const name of DS_COMPONENTS) {
      const p = path.join(dir, name);
      expect(fs.existsSync(p)).toBe(true);
      const src = fs.readFileSync(p, 'utf8');
      expect(src.length).toBeGreaterThan(40);
    }
    const index = fs.readFileSync(path.join(dir, 'index.ts'), 'utf8');
    expect(index).toMatch(/TrackerHero/);
    expect(index).toMatch(/AbstinenceTrackerExperience/);
  });

  test.each(TRACKERS)('$category — expérience Lifestyle + testID smoke', ({ file, experienceTestId, category }) => {
    const src = fs.readFileSync(path.join(__dirname, file), 'utf8');
    expect(src).toMatch(/LIFESTYLE_PRODUCT/);
    if (category === 'alcool') {
      expect(src).toMatch(/AlcoholLifestyleHeader/);
      const header = fs.readFileSync(
        path.join(__dirname, '../design-system/masterpiece/trackers/AlcoholLifestyleHeader.tsx'),
        'utf8',
      );
      expect(header).toMatch(new RegExp(`testID="${experienceTestId}"`));
    } else {
      expect(src).toMatch(new RegExp(`testID="${experienceTestId}"`));
    }
    expect(src).toMatch(/TrackerHero|AbstinenceTrackerExperience|AlcoholLifestyleHeader/);
  });

  test('MasterpieceTrackerShell — pas de carte imbriquée autour du tracker', () => {
    const shell = fs.readFileSync(
      path.join(__dirname, '../design-system/masterpiece/MasterpieceTrackerShell.tsx'),
      'utf8',
    );
    expect(shell).not.toMatch(/MasterpieceCard/);
    expect(shell).toMatch(/habit-tracker-\$\{categoryId\}/);
  });

  test('abstinence vape/porn — AbstinenceTrackerExperience branchée', () => {
    for (const rel of ['../design-system/VapeTracker.tsx', '../design-system/PornTracker.tsx']) {
      const src = fs.readFileSync(path.join(__dirname, rel), 'utf8');
      expect(src).toMatch(/AbstinenceTrackerExperience/);
      expect(src).toMatch(/TrackerTimerRing|lifestyleRail/);
    }
  });

  test('intégration Accueil — quick actions et intents', () => {
    const quick = fs.readFileSync(path.join(__dirname, '../design-system/LifestyleQuickActions.tsx'), 'utf8');
    expect(quick).toMatch(/quickAlcoholZeroDay/);
    expect(quick).toMatch(/quickStartWalk/);
    expect(quick).toMatch(/confirmAlcoholZero/);
    expect(quick).toMatch(/action=call/);
    expect(quick).toMatch(/action=pick/);

    const goals = fs.readFileSync(path.join(__dirname, '../../app/(tabs)/goals.tsx'), 'utf8');
    expect(goals).toMatch(/setActivityIntent/);
    expect(goals).toMatch(/HabitSetupFlow/);
    expect(goals).toMatch(/PersonnelCategoryIntro/);

    const campChrono = fs.readFileSync(path.join(__dirname, '../design-system/CampChronoSummaries.tsx'), 'utf8');
    expect(campChrono).toMatch(/sportActivityId/);
    expect(campChrono).toMatch(/Marche/);

    const svc = fs.readFileSync(
      path.join(__dirname, '../domain/services/lifestyleQuickActionService.ts'),
      'utf8',
    );
    expect(svc).toMatch(/declareZeroDay/);
    expect(svc).toMatch(/startChallengeSession/);
  });

  test('objectifs & routines — cartes DS conservées', () => {
    const goals = fs.readFileSync(path.join(__dirname, '../../app/(tabs)/goals.tsx'), 'utf8');
    expect(goals).toMatch(/MasterpieceListRowContent/);
    const routines = fs.readFileSync(path.join(__dirname, '../design-system/LifestyleRoutinesPanel.tsx'), 'utf8');
    expect(routines).toMatch(/completeRoutineStep/);
    expect(routines).toMatch(/listTodayRoutines/);
  });

  test('CI M3 — versionCode ≥ 1117', () => {
    const wf = fs.readFileSync(
      path.join(__dirname, '../../.github/workflows/android-internal-qa.yml'),
      'utf8',
    );
    const m = wf.match(/INTERNAL_QA_VERSION_CODE_LIFESTYLE: '(\d+)'/);
    expect(m).not.toBeNull();
    expect(Number(m![1])).toBeGreaterThanOrEqual(1117);
    expect(wf).toMatch(/masterpiece-m3-qa/);
  });

  (nodeSqliteAvailable() ? test : test.skip)('quickAlcoholZeroDay — enregistre un jour sans alcool', async () => {
    const t = await openNodeSqliteDb();
    const spy = jest.spyOn(dbClient, 'getDb').mockResolvedValue(t.db);
    try {
      const { quickAlcoholZeroDay } = require('../domain/services/lifestyleQuickActionService');
      const r = await quickAlcoholZeroDay();
      expect(r.ok).toBe(true);
    } finally {
      spy.mockRestore();
      t.close();
    }
  });
});