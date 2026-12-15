import fs from 'fs';
import path from 'path';
import { MASTERPIECE_THEME_IDS } from '../design-system/masterpiece/tokens';
import {
  assertAllMasterpieceSemanticThemes,
  buildMasterpieceSemanticTokens,
} from '../design-system/masterpiece/semanticTokens';

const run = process.env.JEST_LIFESTYLE_PRODUCT === '1';
const describeIf = run ? describe : describe.skip;

describeIf('LIFESTYLE 05 M1 — tokens sémantiques', () => {
  test('6 thèmes — rôles surface/accent/feedback complets', () => {
    assertAllMasterpieceSemanticThemes();
    for (const id of MASTERPIECE_THEME_IDS) {
      const t = buildMasterpieceSemanticTokens(id);
      expect(t.accent.brand).toMatch(/^#/);
      expect(t.surface.card).toMatch(/^#/);
      expect(t.chart.gradientStart).toBe(t.surface.card);
    }
  });

  test('composants M1.4 présents (ListRow, FilterChip, semantic)', () => {
    const dir = path.join(__dirname, '../design-system/masterpiece');
    expect(fs.readFileSync(path.join(dir, 'MasterpieceListRow.tsx'), 'utf8')).toMatch(
      /useMasterpieceSemanticTokens/,
    );
    expect(fs.readFileSync(path.join(dir, 'MasterpieceFilterChip.tsx'), 'utf8')).toMatch(
      /semantic\.border\.focus/,
    );
    expect(fs.readFileSync(path.join(dir, 'MasterpieceCard.tsx'), 'utf8')).toMatch(/semantic\.surface/);
  });

  test('adoption Accueil / Objectifs / Journal', () => {
    const camp = fs.readFileSync(path.join(__dirname, '../../app/(tabs)/camp.tsx'), 'utf8');
    expect(camp).toMatch(/useMasterpieceSemanticTokens/);
    expect(camp).toMatch(/semantic\.border\.subtle/);
    const objectives = fs.readFileSync(
      path.join(__dirname, '../design-system/LifestyleMissionsOverview.tsx'),
      'utf8',
    );
    expect(objectives).toMatch(/MasterpieceFilterChip/);
    const journal = fs.readFileSync(path.join(__dirname, '../../app/(tabs)/journal.tsx'), 'utf8');
    expect(journal).toMatch(/MasterpieceFilterChip/);
  });

  test('M1.5 missions renouvelables — MasterpieceMissionCardShell', () => {
    const daily = fs.readFileSync(path.join(__dirname, '../design-system/DailyQuestsBlock.tsx'), 'utf8');
    expect(daily).toMatch(/MasterpieceMissionCardShell/);
    const weekly = fs.readFileSync(path.join(__dirname, '../design-system/WeeklyQuestsBlock.tsx'), 'utf8');
    expect(weekly).toMatch(/MasterpieceMissionCardShell/);
  });

  test('M1.5 ListRow habitudes / quêtes personnelles', () => {
    const goals = fs.readFileSync(path.join(__dirname, '../../app/(tabs)/goals.tsx'), 'utf8');
    expect(goals).toMatch(/MasterpieceListRowContent/);
    expect(goals).toMatch(/MasterpieceHabitsHub/);
    const personal = fs.readFileSync(
      path.join(__dirname, '../design-system/PersonalQuestsBlock.tsx'),
      'utf8',
    );
    expect(personal).toMatch(/MasterpieceListRowContent/);
    const row = fs.readFileSync(
      path.join(__dirname, '../design-system/masterpiece/MasterpieceListRow.tsx'),
      'utf8',
    );
    expect(row).toMatch(/MasterpieceListRowContent/);
  });

  test('M1.4 MasterpieceField', () => {
    const mpDir = path.join(__dirname, '../design-system/masterpiece');
    const field = fs.readFileSync(path.join(mpDir, 'MasterpieceField.tsx'), 'utf8');
    expect(field).toMatch(/semantic\.surface\.inset/);
    const journal = fs.readFileSync(path.join(__dirname, '../../app/(tabs)/journal.tsx'), 'utf8');
    expect(journal).toMatch(/MasterpieceField/);
    const noteSheet = fs.readFileSync(
      path.join(__dirname, '../design-system/masterpiece/journal/JournalNoteSheet.tsx'),
      'utf8',
    );
    expect(noteSheet).toMatch(/lifestyle-journal-body/);
    const stats = fs.readFileSync(path.join(__dirname, '../../app/(tabs)/stats.tsx'), 'utf8');
    expect(stats).toMatch(/useMasterpieceThemedStyles/);
    expect(stats).toMatch(/bilan-category-/);
  });

  test('adoption Paramètres (M1 tranche 3)', () => {
    const settings = fs.readFileSync(path.join(__dirname, '../../app/settings/index.tsx'), 'utf8');
    const backupPage = fs.readFileSync(path.join(__dirname, '../../app/settings/backup.tsx'), 'utf8');
    expect(settings).toMatch(/LifestyleSettingsHub/);
    expect(settings).toMatch(/lifestyle-settings-scroll/);
    expect(backupPage).toMatch(/BackupSettingsSection embedded/);
    const theme = fs.readFileSync(path.join(__dirname, '../design-system/ThemeAppearanceSection.tsx'), 'utf8');
    expect(theme).toMatch(/semantic\.accent\.reward/);
    const backup = fs.readFileSync(path.join(__dirname, '../design-system/BackupSettingsSection.tsx'), 'utf8');
    expect(backup).toMatch(/testID="lifestyle-backup-export"/);
  });
});