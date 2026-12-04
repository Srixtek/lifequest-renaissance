import fs from 'fs';
import path from 'path';
import { DIVERS_MAX_CONFIRMATIONS_PER_DAY } from '../domain/services/diversTrackerService';

const ROOT = path.join(__dirname, '../..');

describe('V1-10I-A — prévisualisation quotidienne (I-A01 / I-A14)', () => {
  test('harness quotidien + script capture IA', () => {
    const harness = fs.readFileSync(path.join(ROOT, 'src/qa/VisualQaHarness.tsx'), 'utf8');
    expect(harness).toMatch(/VisualQaProdPanels/);
    const daily = fs.readFileSync(path.join(ROOT, 'src/qa/VisualQaProdPanels.tsx'), 'utf8');
    for (const id of [
      'home',
      'habits',
      'missions',
      'daily-vape',
      'daily-alcool',
      'daily-sport',
      'daily-proches',
      'daily-sans-ecran',
      'daily-porn',
      'daily-divers',
      'bilan',
      'bilan-sport',
      'bilan-alcool',
    ]) {
      expect(daily).toMatch(new RegExp(`'${id}'`));
    }
    expect(fs.existsSync(path.join(ROOT, 'scripts/visual-ia-capture.mjs'))).toBe(true);
    expect(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8')).toMatch(/qa:visual:ia:capture/);
  });

  test('empreinte rendu — dépendances quotidiennes', () => {
    const fp = fs.readFileSync(path.join(ROOT, 'scripts/visual-render-fingerprint.mjs'), 'utf8');
    for (const rel of [
      'src/qa/VisualQaProdPanels.tsx',
      'src/design-system/VapeTracker.tsx',
      'app/(tabs)/camp.tsx',
      'src/data/content/habitCategories.ts',
    ]) {
      expect(fp.includes(rel)).toBe(true);
    }
  });
});

describe('V1-10I-A — navigation & accueil (I-A02)', () => {
  test('camp — 7 habitudes, missions, pas pseudo RPG', () => {
    const camp = fs.readFileSync(path.join(ROOT, 'app/(tabs)/camp.tsx'), 'utf8');
    expect(camp).toMatch(/7 habitudes/);
    expect(camp).toMatch(/HABIT_CATEGORIES/);
    expect(camp).toMatch(/DailyQuestsBlock/);
    expect(camp).not.toMatch(/profile\?\.pseudo/);
  });

  test('vape — titre court sans « séances déclarées »', () => {
    const tpl = fs.readFileSync(path.join(ROOT, 'src/data/content/goalTemplates.ts'), 'utf8');
    expect(tpl).toMatch(/title: 'Vape'/);
    expect(tpl).not.toMatch(/séances déclarées/);
  });

  test('CategoryHeader — pas de maxWidth 360', () => {
    const src = fs.readFileSync(path.join(ROOT, 'src/design-system/CategoryHeader.tsx'), 'utf8');
    expect(src).not.toMatch(/maxWidth:\s*360/);
    expect(src).toMatch(/useSafeAreaInsets/);
  });
});

describe('V1-10I-A — missions (I-A03)', () => {
  test('DailyQuestsBlock — sections réclamables / en cours / disponibles', () => {
    const src = fs.readFileSync(path.join(ROOT, 'src/design-system/DailyQuestsBlock.tsx'), 'utf8');
    expect(src).toMatch(/À réclamer/);
    expect(src).toMatch(/En cours/);
    expect(src).toMatch(/Disponibles/);
    expect(src).toMatch(/Chargement des missions/);
    expect(src).toMatch(/CollapsibleSection title="Infos missions du jour"/);
  });
});

describe('V1-10I-A — trackers & comportements hérités (I-A04–10)', () => {
  test('chrono abstinence partagé — vape / porn / alcool', () => {
    const src = fs.readFileSync(path.join(ROOT, 'src/design-system/AbstinenceChronoPanel.tsx'), 'utf8');
    expect(src).toMatch(/vape/);
    expect(src).toMatch(/porn/);
    expect(src).toMatch(/alcohol/);
  });

  test('calendriers trackers branchés', () => {
    for (const file of [
      'VapeTracker.tsx',
      'AlcoholTracker.tsx',
      'SportTracker.tsx',
      'ProchesTracker.tsx',
      'ScreenFreeTracker.tsx',
      'DiversTracker.tsx',
      'PornTracker.tsx',
    ]) {
      const src = fs.readFileSync(path.join(ROOT, `src/design-system/${file}`), 'utf8');
      expect(src).toMatch(/TrackerMonthCalendarSection|MonthlyCalendar/);
    }
  });

  test('divers — max 3 confirmations', () => {
    expect(DIVERS_MAX_CONFIRMATIONS_PER_DAY).toBe(3);
    const src = fs.readFileSync(path.join(ROOT, 'src/design-system/DiversTracker.tsx'), 'utf8');
    expect(src).toMatch(/Bloqué/);
  });
});

describe('V1-10I-A — bilan (I-A11 / I-A12)', () => {
  test('stats — 7 tuiles KPI pressables, pas de pie chart overview', () => {
    const src = fs.readFileSync(path.join(ROOT, 'app/(tabs)/stats.tsx'), 'utf8');
    expect(src).toMatch(/periodOverviewKpis\.map/);
    expect(src).toMatch(/setCategoryFilter\(line\.categoryId\)/);
    expect(src).not.toMatch(/BilanPieChart/);
    expect(src).toMatch(/BilanRecordGrid/);
  });

  test('bilan — grammes 0,4 via evolutionGramsFromMg (G00)', () => {
    const svc = fs.readFileSync(path.join(ROOT, 'src/domain/services/bilanAdvancedService.ts'), 'utf8');
    expect(svc).toMatch(/evolutionGramsFromMg/);
  });
});

describe('V1-10I-A — finitions RPG léger (I-A13)', () => {
  test('ItemTile — libellé jusqu’à 2 lignes sans art', () => {
    const src = fs.readFileSync(path.join(ROOT, 'src/design-system/ux/ItemTile.tsx'), 'utf8');
    expect(src).toMatch(/numberOfLines=\{art \? 1 : 2\}/);
  });

  test('connecteurs compétences conservés (R4)', () => {
    const src = fs.readFileSync(path.join(ROOT, 'src/design-system/hero/HeroSkillTreeGrid.tsx'), 'utf8');
    expect(src).toMatch(/connector/);
  });
});