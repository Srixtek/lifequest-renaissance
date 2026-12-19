const run = process.env.JEST_LIFESTYLE_PRODUCT === '1';
const describeIf = run ? describe : describe.skip;
const fs = require('fs');
const path = require('path');

describeIf('LIFESTYLE 05 redemption targeted — restauration fixture', () => {
  const smoke = fs.readFileSync(path.join(__dirname, '../../scripts/android-internal-smoke.sh'), 'utf8');
  const fixture = fs.readFileSync(path.join(__dirname, '../qa/bundledRedemptionGateFixture.ts'), 'utf8');

  test('fixture 90j — restore forcé post U1 + Phase E align', () => {
    expect(smoke).toMatch(/qaBundledFixture=1/);
    expect(smoke).toMatch(/qaPhaseEFixture=1/);
    expect(fixture).toMatch(/restoreBundledRedemptionFixtureForPhaseE/);
    expect(fixture).toMatch(/REDEMPTION_FIXTURE_PSEUDO/);
  });

  test('barres GOAL restore gate intactes', () => {
    expect(smoke).toMatch(/goal 10 PASS/);
    expect(smoke).toMatch(/compare points post-restore/);
  });

  test('captures trackers — attente chargement Proches/Divers/Sans écran', () => {
    expect(smoke).toMatch(/wait_category_tracker_ready/);
    expect(smoke).toMatch(/wait-tracker/);
  });
});