import fs from 'fs';
import path from 'path';

const run = process.env.JEST_LIFESTYLE_PRODUCT === '1';
const describeIf = run ? describe : describe.skip;

describeIf('LIFESTYLE 04-R3 — objectifs & missions overview', () => {
  test('LifestyleMissionsOverview — 3 sections sans grille habitudes', () => {
    const src = fs.readFileSync(
      path.join(__dirname, '../design-system/LifestyleMissionsOverview.tsx'),
      'utf8',
    );
    expect(src).toMatch(/Mes objectifs/);
    expect(src).toMatch(/LifestyleRoutinesPanel/);
    expect(src).not.toMatch(/DAILY_HABIT_NAV_CATEGORIES/);
  });
});