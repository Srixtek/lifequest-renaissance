/**
 * Checkpoint 2 — garde-fous ciblés thèmes (UIA + smoke), sans affaiblir GOAL.
 */
const run = process.env.JEST_LIFESTYLE_PRODUCT === '1';
const describeIf = run ? describe : describe.skip;
const fs = require('fs');
const path = require('path');

describeIf('LIFESTYLE 05 redemption targeted — thèmes', () => {
  const smoke = fs.readFileSync(path.join(__dirname, '../../scripts/android-internal-smoke.sh'), 'utf8');
  const uia = fs.readFileSync(path.join(__dirname, '../../scripts/android-internal-uiautomator.py'), 'utf8');
  const themeSection = fs.readFileSync(
    path.join(__dirname, '../design-system/ThemeAppearanceSection.tsx'),
    'utf8',
  );

  test('UIA — assert accessibility selected sur theme-pick', () => {
    expect(uia).toMatch(/assert-theme-pick-selected/);
    expect(uia).toMatch(/element_accessibility_selected/);
  });

  test('smoke Phase E — selected puis palette Accueil, pas badge Actif obligatoire', () => {
    expect(smoke).toMatch(/assert-theme-pick-selected/);
    expect(smoke).toMatch(/lifestyle-active-theme-id/);
    expect(smoke).not.toMatch(/badge Actif absent/);
  });

  test('smoke Phase E — persistance après redémarrage', () => {
    expect(smoke).toMatch(/force-stop/);
    expect(smoke).toMatch(/thème Ambre non persisté/);
  });

  test('Apparence — grille responsive petit viewport', () => {
    expect(themeSection).toMatch(/useNarrowGridCellWidth/);
  });
});