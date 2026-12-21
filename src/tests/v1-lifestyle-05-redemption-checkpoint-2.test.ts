/**
 * MASTERPIECE redemption — checkpoint 2 guards (fixture 90j, DA nocturne pilotes, smoke strict).
 * Internal QA accueil release uses versionCode 1125 on cursor/redemption-checkpoint-2-0843.
 */
const run = process.env.JEST_LIFESTYLE_PRODUCT === '1';
const describeIf = run ? describe : describe.skip;

describeIf('LIFESTYLE 05 redemption checkpoint 2', () => {
  test('fixture 90j bootstrap flag + asset', () => {
    const { shouldBootstrapRedemptionFixture, REDEMPTION_FIXTURE_PSEUDO } = require('../qa/bundledRedemptionGateFixture');
    const prev = process.env.EXPO_PUBLIC_LIFESTYLE_QA_REDEMPTION_FIXTURE;
    const prevQa = process.env.EXPO_PUBLIC_ANDROID_INTERNAL_QA;
    const prevRestore = process.env.EXPO_PUBLIC_LIFESTYLE_QA_RESTORE;
    process.env.EXPO_PUBLIC_ANDROID_INTERNAL_QA = '1';
    process.env.EXPO_PUBLIC_LIFESTYLE_QA_RESTORE = '1';
    process.env.EXPO_PUBLIC_LIFESTYLE_QA_REDEMPTION_FIXTURE = '1';
    expect(shouldBootstrapRedemptionFixture()).toBe(true);
    process.env.EXPO_PUBLIC_LIFESTYLE_QA_REDEMPTION_FIXTURE = '0';
    expect(shouldBootstrapRedemptionFixture()).toBe(false);
    process.env.EXPO_PUBLIC_LIFESTYLE_QA_REDEMPTION_FIXTURE = prev;
    process.env.EXPO_PUBLIC_ANDROID_INTERNAL_QA = prevQa;
    process.env.EXPO_PUBLIC_LIFESTYLE_QA_RESTORE = prevRestore;
    expect(REDEMPTION_FIXTURE_PSEUDO).toBe('Fixture90j');
  });

  test('Nocturne cabinet pilotes Accueil / Habitudes / Bilan', () => {
    const { masterpieceDaVariantFor } = require('../config/masterpieceVisualMode');
    expect(masterpieceDaVariantFor('camp')).toBe('nocturne');
    expect(masterpieceDaVariantFor('habits')).toBe('nocturne');
    expect(masterpieceDaVariantFor('bilan')).toBe('nocturne');
  });

  test('succès — libellés familles uniques', () => {
    const { listLifestyleAchievementFamilies } = require('../domain/services/lifestyleAchievementService');
    const families = listLifestyleAchievementFamilies();
    const labels = families.map((f: { label: string }) => f.label);
    const unique = new Set(labels);
    expect(unique.size).toBe(labels.length);
    expect(labels.length).toBeGreaterThan(3);
  });

  test('thèmes — testID smoke (theme-pick / theme-active)', () => {
    const src = require('fs').readFileSync(
      require('path').join(__dirname, '../design-system/ThemeAppearanceSection.tsx'),
      'utf8',
    );
    expect(src).toMatch(/testID=\{`theme-pick-\$\{id\}`\}/);
    expect(src).toMatch(/testID=\{`theme-active-\$\{id\}`\}/);
  });

  test('CI redemption checkpoint 2 — versionCode 1125 (accueil)', () => {
    const workflow = require('fs').readFileSync(
      require('path').join(__dirname, '../../.github/workflows/android-internal-qa.yml'),
      'utf8',
    );
    expect(workflow).toMatch(/REDEMPTION_CHECKPOINT_2_CI/);
    expect(workflow).toMatch(/1125/);
    expect(workflow).toMatch(/redemption-checkpoint-2-accueil-qa/);
    expect(workflow).toMatch(/cursor\/redemption-checkpoint-2-0843/);
  });

  test('fixture 90j — ne remplace pas profil existant (upgrade U1)', () => {
    const src = require('fs').readFileSync(
      require('path').join(__dirname, '../qa/bundledRedemptionGateFixture.ts'),
      'utf8',
    );
    expect(src).toMatch(/profile\.pseudo !== REDEMPTION_FIXTURE_PSEUDO/);
    expect(src).toMatch(/restoreBundledRedemptionFixtureForced/);
    const smoke = require('fs').readFileSync(
      require('path').join(__dirname, '../../scripts/android-internal-smoke.sh'),
      'utf8',
    );
    expect(smoke).toMatch(/qaBundledFixture=1/);
    expect(smoke).toMatch(/qaPhaseEFixture=1/);
    expect(smoke).toMatch(/qaEnsureAccueilMissions=1/);
  });
});