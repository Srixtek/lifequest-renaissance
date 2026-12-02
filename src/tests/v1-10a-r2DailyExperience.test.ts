import * as fs from 'fs';
import * as path from 'path';
import { DIVERS_MAX_CONFIRMATIONS_PER_DAY } from '../domain/services/diversTrackerService';
import { SCREEN_FREE_MILESTONE_MINUTES } from '../domain/models/challengeSession';

describe('V1-10A-R2 — calendriers trackers', () => {
  test('Sport/Vape/Porn — calendrier branché', () => {
    for (const file of ['SportTracker.tsx', 'VapeTracker.tsx', 'PornTracker.tsx']) {
      const src = fs.readFileSync(path.join(__dirname, `../design-system/${file}`), 'utf8');
      expect(src).toMatch(/TrackerMonthCalendarSection/);
      expect(src).toMatch(/TrackerDayDetailBlock/);
      expect(src).toMatch(/refreshToken/);
    }
  });

  test('TrackerMonthCalendarSection — garde async stale + refreshToken', () => {
    const src = fs.readFileSync(path.join(__dirname, '../design-system/TrackerMonthCalendarSection.tsx'), 'utf8');
    expect(src).toMatch(/genRef/);
    expect(src).toMatch(/refreshToken/);
    expect(src).toMatch(/sportMonthVisuals/);
    expect(src).toMatch(/vapeMonthVisuals/);
    expect(src).toMatch(/pornMonthVisuals/);
  });

  test('sans écran — requête mois bornée', () => {
    const src = fs.readFileSync(path.join(__dirname, '../domain/services/trackerMonthVisualsService.ts'), 'utf8');
    expect(src).toMatch(/substr\(ended_utc, 1, 10\)/);
  });

  test('divers — service détail jour exporté', () => {
    const src = fs.readFileSync(path.join(__dirname, '../domain/services/trackerDayDetailService.ts'), 'utf8');
    expect(src).toMatch(/loadTrackerDayDetail/);
    expect(src).toMatch(/historicScreenFreeMilestones/);
  });
});

describe('V1-10A-R2 — divers bloqué 3/3', () => {
  test('ActivityCard — bouton Bloqué + message', () => {
    const src = fs.readFileSync(path.join(__dirname, '../design-system/DiversTracker.tsx'), 'utf8');
    expect(src).toMatch(/label="Bloqué"/);
    expect(src).toMatch(/Nombre maximum atteint aujourd/);
    expect(DIVERS_MAX_CONFIRMATIONS_PER_DAY).toBe(3);
  });
});

describe('V1-10A-R2 — compétences & équip', () => {
  test('graphe orthogonal + panneau bastion retiré', () => {
    const grid = fs.readFileSync(path.join(__dirname, '../design-system/hero/HeroSkillTreeGrid.tsx'), 'utf8');
    expect(grid).toMatch(/connectorBranch/);
    expect(grid).toMatch(/skill_locked/);
    const panel = fs.readFileSync(path.join(__dirname, '../design-system/hero/HeroCompetencesPanel.tsx'), 'utf8');
    expect(panel).not.toMatch(/Bonus bastion/);
    expect(panel).toMatch(/points insuffisants/);
  });

  test('inventaire — barre filtres scrollable 48dp', () => {
    const src = fs.readFileSync(path.join(__dirname, '../design-system/hero/HeroInventairePanel.tsx'), 'utf8');
    expect(src).toMatch(/ScrollView horizontal/);
    expect(src).toMatch(/minHeight: 48/);
  });

  test('paper doll — armure à droite', () => {
    const src = fs.readFileSync(path.join(__dirname, '../design-system/hero/HeroPaperDoll.tsx'), 'utf8');
    expect(src).toMatch(/renderSlot\('trinket'/);
    expect(src).toMatch(/renderSlot\('body'/);
    const bodyIdx = src.indexOf("renderSlot('body'");
    const centerIdx = src.indexOf('styles.centerCol');
    const trinketIdx = src.indexOf("renderSlot('trinket'");
    expect(bodyIdx).toBeGreaterThan(trinketIdx);
    expect(bodyIdx).toBeGreaterThan(centerIdx);
  });
});

describe('V1-10A-R2 — portefeuille & sans écran historique', () => {
  test('TabWallet — libellé éclats', () => {
    const src = fs.readFileSync(path.join(__dirname, '../design-system/ux/TabWalletTitleBar.tsx'), 'utf8');
    expect(src).toMatch(/éclats/);
  });

  test('sans écran — paliers historiques', () => {
    const src = fs.readFileSync(path.join(__dirname, '../design-system/ScreenFreeTracker.tsx'), 'utf8');
    expect(src).toMatch(/historicScreenFreeMilestones/);
    expect(src).toMatch(/SCREEN_FREE_MILESTONE_MINUTES/);
    expect(SCREEN_FREE_MILESTONE_MINUTES).toEqual([15, 30, 60, 120, 240, 480]);
  });
});