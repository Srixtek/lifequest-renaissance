import * as fs from 'fs';
import * as path from 'path';
import { MANDATORY_PRODUCTION_SCREENS, VISUAL_CAPTURE_MATRIX } from '../qa/visualQaConfig';
import { fixtureSkillBoard, VISUAL_QA_CLASS_IDS } from '../qa/visualFixtures';

const ROOT = path.join(__dirname, '../..');

describe('V1-10E-R — config captures', () => {
  test('matrice 33 entrées A/R/SC/C', () => {
    expect(VISUAL_CAPTURE_MATRIX.length).toBe(33);
    expect(VISUAL_CAPTURE_MATRIX.every((e) => e.captureKind !== 'placeholder')).toBe(true);
  });

  test('buildSkillBoard — 6 nœuds × 4 classes', () => {
    for (const classId of VISUAL_QA_CLASS_IDS) {
      const board = fixtureSkillBoard(classId);
      expect(board.nodes).toHaveLength(6);
    }
  });

  test('visual-qa-config.json présent ou exportable', () => {
    const cfg = path.join(ROOT, 'qa/visual/visual-qa-config.json');
    if (!fs.existsSync(cfg)) return;
    const parsed = JSON.parse(fs.readFileSync(cfg, 'utf8'));
    expect(parsed.mandatoryProductionScreens).toEqual(MANDATORY_PRODUCTION_SCREENS);
  });

  test('Harness sans import db direct', () => {
    const src = fs.readFileSync(path.join(ROOT, 'src/qa/VisualQaHarness.tsx'), 'utf8');
    expect(src).not.toMatch(/getDb|expo-sqlite/);
  });

  test('visual-defects sections A–D', () => {
    const defects = JSON.parse(fs.readFileSync(path.join(ROOT, 'qa/visual/visual-defects.json'), 'utf8'));
    expect(defects.sections.A).toBeTruthy();
    expect(defects.sections.B).toBeTruthy();
    expect(defects.sections.C).toBeTruthy();
    expect(defects.sections.D).toBeTruthy();
  });
});