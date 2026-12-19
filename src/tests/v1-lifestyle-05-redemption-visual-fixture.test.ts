const run = process.env.JEST_LIFESTYLE_PRODUCT === '1';
const describeIf = run ? describe : describe.skip;

describeIf('Lifestyle 05 redemption — fixture visuelle 90j', () => {
  test('dates relatives + historiques trackers', () => {
    const fs = require('fs');
    const path = require('path');
    const fixture = fs.readFileSync(
      path.join(__dirname, 'helpers/lifestyleRedemptionFixture.ts'),
      'utf8',
    );
    const seed = fs.readFileSync(path.join(__dirname, 'helpers/seedRedemptionTrackerHistory.ts'), 'utf8');
    const smoke = fs.readFileSync(path.join(__dirname, '../../scripts/android-internal-smoke.sh'), 'utf8');
    expect(fixture).toMatch(/redemptionFixtureWindow/);
    expect(fixture).not.toMatch(/claimLifestyleAchievementStars\(db, 'first_journal'\)/);
    expect(seed).toMatch(/seedRedemptionTrackerHistory/);
    expect(seed).toMatch(/addSession/);
    expect(seed).toMatch(/addCall/);
    expect(smoke).toMatch(/wait_category_tracker_ready/);
    expect(smoke).toMatch(/first_proches/);
  });
});