/**
 * MASTERPIECE REDEMPTION — Phase D (Lumière atelier) guards.
 */
import fs from 'fs';
import path from 'path';

const run = process.env.JEST_LIFESTYLE_PRODUCT === '1';
const describeIf = run ? describe : describe.skip;

describeIf('LIFESTYLE 05 redemption D — Lumière atelier', () => {
  test('MasterpieceCard — bord accent optionnel', () => {
    const src = fs.readFileSync(
      path.join(__dirname, '../design-system/masterpiece/MasterpieceCard.tsx'),
      'utf8',
    );
    expect(src).toMatch(/accentBorderColor/);
    expect(src).toMatch(/borderLeftWidth: 3/);
  });

  test('hub habitudes — grille 2 colonnes + barre progression', () => {
    const src = fs.readFileSync(
      path.join(__dirname, '../design-system/masterpiece/MasterpieceHabitsHub.tsx'),
      'utf8',
    );
    expect(src).toMatch(/habit-hub-root/);
    expect(src).toMatch(/useNarrowGridCellWidth\('48%'\)/);
    expect(src).toMatch(/cell: \{ width: cellWidth \}/);
    expect(src).toMatch(/MasterpieceProgressStrip/);
    expect(src).toMatch(/categoryProgress/);
  });

  test('journal — timeline rail gauche', () => {
    const src = fs.readFileSync(
      path.join(__dirname, '../design-system/masterpiece/journal/JournalTimeline.tsx'),
      'utf8',
    );
    expect(src).toMatch(/borderLeftWidth: 2/);
  });

  test('objectifs — sections séparées avec accents', () => {
    const src = fs.readFileSync(
      path.join(__dirname, '../design-system/LifestyleMissionsOverview.tsx'),
      'utf8',
    );
    expect(src).toMatch(/accentBorderColor=\{semantic\.accent\.interactive\}/);
    expect(src).toMatch(/objectives-section-missions/);
  });

  test('missions quotidiennes — barre acceptation', () => {
    const src = fs.readFileSync(
      path.join(__dirname, '../design-system/DailyQuestsBlock.tsx'),
      'utf8',
    );
    expect(src).toMatch(/daily-missions-accept-progress/);
  });
});