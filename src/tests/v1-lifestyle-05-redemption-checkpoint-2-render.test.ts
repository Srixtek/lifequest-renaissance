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
    expect(cal).toMatch(/fitWithoutScroll/);
  });

  test('paramètres hub — pas de réduction auto du titre', () => {
    const hub = fs.readFileSync(path.join(__dirname, '../design-system/LifestyleSettingsHub.tsx'), 'utf8');
    expect(hub).not.toMatch(/adjustsFontSizeToFit/);
    expect(hub).not.toMatch(/title:\s*\{[^}]*flex:\s*1/s);
  });

  test('journal — titre semaine court', () => {
    const journal = fs.readFileSync(path.join(__dirname, '../../app/(tabs)/journal.tsx'), 'utf8');
    expect(journal).toMatch(/formatShortWeekRangeFr/);
    const weekly = fs.readFileSync(path.join(__dirname, '../domain/rules/weeklyTracking.ts'), 'utf8');
    expect(weekly).toMatch(/formatShortWeekRangeFr/);
  });

  test('habitudes — libellés semaine sans pts·j', () => {
    const svc = fs.readFileSync(
      path.join(__dirname, '../domain/services/habitsWeekAggregateService.ts'),
      'utf8',
    );
    expect(svc).not.toMatch(/pts-j/);
    expect(svc).toMatch(/formatHabitWeekSummaryLine/);
  });

  test('succès KPI — tuiles flex égales sans ellipsis largeur fixe', () => {
    const panel = fs.readFileSync(
      path.join(__dirname, '../design-system/LifestyleAchievementFamiliesPanel.tsx'),
      'utf8',
    );
    expect(panel).toMatch(/flex: 1,\s*minWidth: 0/);
    expect(panel).toMatch(/numberOfLines=\{2\}/);
  });

  test('objectifs personnels — en-tête statique sans Reanimated entry', () => {
    const camp = fs.readFileSync(path.join(__dirname, '../../app/(tabs)/camp.tsx'), 'utf8');
    expect(camp).toMatch(/camp-section-priorities/);
    expect(camp).toMatch(/collapsable=\{false\}/);
    expect(camp).toMatch(/animateEntry=\{false\}/);
    const header = fs.readFileSync(
      path.join(__dirname, '../design-system/masterpiece/MasterpieceSectionHeader.tsx'),
      'utf8',
    );
    expect(header).toMatch(/animateEntry\?: boolean/);
    expect(header).toMatch(/if \(!animateEntry\) return <View style=\{styles\.row\}>/);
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