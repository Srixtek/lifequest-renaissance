/**
 * Checkpoint 2 — gardes rendu (sans smoke) post-499d582.
 */
import fs from 'fs';
import path from 'path';

const run = process.env.JEST_LIFESTYLE_PRODUCT === '1';
const describeIf = run ? describe : describe.skip;

describeIf('LIFESTYLE 05 redemption checkpoint 2 — rendu ciblé', () => {
  test('paramètres hub — titres visibles (ink explicite)', () => {
    const settings = fs.readFileSync(path.join(__dirname, '../../app/settings/index.tsx'), 'utf8');
    expect(settings).toMatch(/lifestyle-settings-hub-title/);
    expect(settings).toMatch(/color: colors\.ink/);
    const hub = fs.readFileSync(path.join(__dirname, '../design-system/LifestyleSettingsHub.tsx'), 'utf8');
    expect(hub).toMatch(/color: colors\.ink/);
  });

  test('journal semaine — cellules fixes + scroll horizontal', () => {
    const cal = fs.readFileSync(
      path.join(__dirname, '../design-system/masterpiece/calendar/WeekCalendar.tsx'),
      'utf8',
    );
    expect(cal).toMatch(/ScrollView/);
    expect(cal).toMatch(/useWindowDimensions/);
    expect(cal).toMatch(/cellWidth/);
  });

  test('succès KPI — tuiles flex égales sans ellipsis largeur fixe', () => {
    const panel = fs.readFileSync(
      path.join(__dirname, '../design-system/LifestyleAchievementFamiliesPanel.tsx'),
      'utf8',
    );
    expect(panel).toMatch(/flex: 1,\s*minWidth: 0/);
    expect(panel).toMatch(/numberOfLines=\{2\}/);
  });

  test('missions accueil — reload thème + filtre titres', () => {
    const block = fs.readFileSync(path.join(__dirname, '../design-system/DailyQuestsBlock.tsx'), 'utf8');
    expect(block).toMatch(/useThemeStore/);
    expect(block).toMatch(/renderableCards/);
    expect(block).toMatch(/daily-mission-title-/);
    expect(block).toMatch(/semantic\.text\.primary/);
    expect(block).toMatch(/variant === 'compact'/);
    expect(block).toMatch(/MasterpieceMissionListGroup/);
    expect(block).toMatch(/MasterpieceMissionCompactRow/);
  });
});