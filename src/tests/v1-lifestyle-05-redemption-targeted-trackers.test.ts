const run = process.env.JEST_LIFESTYLE_PRODUCT === '1';
const describeIf = run ? describe : describe.skip;
const fs = require('fs');
const path = require('path');

describeIf('LIFESTYLE 05 redemption targeted — trackers hub', () => {
  const smoke = fs.readFileSync(path.join(__dirname, '../../scripts/android-internal-smoke.sh'), 'utf8');
  const uia = fs.readFileSync(path.join(__dirname, '../../scripts/android-internal-uiautomator.py'), 'utf8');
  const hub = fs.readFileSync(
    path.join(__dirname, '../design-system/masterpiece/MasterpieceHabitsHub.tsx'),
    'utf8',
  );

  test('smoke — assert 7 habitudes + sport long wait', () => {
    expect(smoke).toMatch(/assert-habit-trackers/);
    expect(smoke).toMatch(/wait-sport-tracker/);
    expect(uia).toMatch(/wait_sport_tracker|wait-sport-tracker/);
  });

  test('hub Habitudes — grille responsive', () => {
    expect(hub).toMatch(/useNarrowGridCellWidth/);
    expect(hub).toMatch(/habit-hub-/);
  });

  test('smoke — habits nocturne liste semaine ou hub historique', () => {
    expect(smoke).toMatch(/habits-week-list-root/);
    expect(smoke).toMatch(/habit-hub-root/);
  });

  test('liste semaine nocturne', () => {
    const weekList = fs.readFileSync(
      path.join(__dirname, '../design-system/masterpiece/MasterpieceHabitsWeekList.tsx'),
      'utf8',
    );
    expect(weekList).toMatch(/habits-week-list-root/);
    const goals = fs.readFileSync(path.join(__dirname, '../../app/(tabs)/goals.tsx'), 'utf8');
    expect(goals).toMatch(/MasterpieceHabitsWeekList/);
  });
});