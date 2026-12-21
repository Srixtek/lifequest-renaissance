const run = process.env.JEST_LIFESTYLE_PRODUCT === '1';
const describeIf = run ? describe : describe.skip;
const fs = require('fs');
const path = require('path');

describeIf('LIFESTYLE 05 redemption targeted — missions accueil', () => {
  const smoke = fs.readFileSync(path.join(__dirname, '../../scripts/android-internal-smoke.sh'), 'utf8');
  const uia = fs.readFileSync(path.join(__dirname, '../../scripts/android-internal-uiautomator.py'), 'utf8');
  const camp = fs.readFileSync(path.join(__dirname, '../../app/(tabs)/camp.tsx'), 'utf8');

  test('scroll camp ScrollView + wait daily missions', () => {
    expect(camp).toMatch(/scrollTestID="lifestyle-camp-scroll"/);
    expect(camp).toMatch(/camp-accueil-sections-ready/);
    expect(uia).toMatch(/lifestyle-camp-scroll/);
    expect(smoke).toMatch(/wait_accueil_missions_visible/);
    expect(smoke).toMatch(/wait-daily-missions/);
    expect(smoke).toMatch(/scroll-camp-top/);
  });

  test('QA ensure missions layout inchangé', () => {
    expect(smoke).toMatch(/qaEnsureAccueilMissions=1/);
    expect(camp).toMatch(/ensureRedemptionAccueilMissionsVisible/);
  });
});