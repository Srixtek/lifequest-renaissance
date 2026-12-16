import fs from 'fs';
import path from 'path';
import { nodeSqliteAvailable } from './helpers/nodeSqliteDb';

const run = process.env.JEST_LIFESTYLE_PRODUCT === '1';
const describeIf = run ? describe : describe.skip;

describeIf('LIFESTYLE 05 MASTERPIECE — M0 gate & produit', () => {
  test('gate QA restore activable via EXPO_PUBLIC_LIFESTYLE_QA_RESTORE', () => {
    const prevQa = process.env.EXPO_PUBLIC_ANDROID_INTERNAL_QA;
    const prevRestore = process.env.EXPO_PUBLIC_LIFESTYLE_QA_RESTORE;
    process.env.EXPO_PUBLIC_ANDROID_INTERNAL_QA = '1';
    process.env.EXPO_PUBLIC_LIFESTYLE_QA_RESTORE = '1';
    jest.resetModules();
    const {
      isLifestyleQaGateRestoreEnabled: enabled,
      stashQaJournalCommitBody,
      takeQaJournalCommitBody,
    } = require('../config/lifestyleQaGate');
    expect(enabled()).toBe(true);
    stashQaJournalCommitBody('smoke-note');
    expect(takeQaJournalCommitBody()).toBe('smoke-note');
    expect(takeQaJournalCommitBody()).toBeNull();
    process.env.EXPO_PUBLIC_LIFESTYLE_QA_RESTORE = '0';
    jest.resetModules();
    const { isLifestyleQaGateRestoreEnabled: off } = require('../config/lifestyleQaGate');
    expect(off()).toBe(false);
    process.env.EXPO_PUBLIC_ANDROID_INTERNAL_QA = prevQa;
    process.env.EXPO_PUBLIC_LIFESTYLE_QA_RESTORE = prevRestore;
  });

  test('composants gate QA et testIDs smoke', () => {
    const files = [
      '../design-system/LifestyleQaGateRestoreButton.tsx',
      '../design-system/DataManagementSettingsSection.tsx',
      '../design-system/BackupSettingsSection.tsx',
      '../design-system/ux/TabWalletTitleBar.tsx',
    ];
    for (const rel of files) {
      const src = fs.readFileSync(path.join(__dirname, rel), 'utf8');
      expect(src.length).toBeGreaterThan(20);
    }
    const hub = fs.readFileSync(
      path.join(__dirname, '../design-system/masterpiece/MasterpieceHabitsHub.tsx'),
      'utf8',
    );
    expect(hub).toMatch(/testID=\{`habit-hub-\$\{c\.id\}`\}/);
    expect(hub).toMatch(/testID="habit-hub-root"/);
    const smoke = fs.readFileSync(
      path.join(__dirname, '../../scripts/android-internal-smoke.sh'),
      'utf8',
    );
    expect(smoke).toMatch(/M0 GATE/);
    expect(smoke).toMatch(/goal 10 PASS/);
    expect(smoke).toMatch(/onboarding\/lifestyle\/restore/);
    expect(smoke).toMatch(/journal\/index\?qaJournalCommit=1/);
    expect(smoke).toMatch(/lifestyle-journal-qa-u1-seed-present/);
    expect(smoke).toMatch(/navigate_lifestyle_journal_tab_light/);
    expect(smoke).toMatch(/m0_journal_commit_manual_sheet/);
    expect(smoke).toMatch(/m0_journal_confirm_entry "\$body" pre/);
    expect(smoke).toMatch(/adb shell interprète « & »/);
    const journalTab = fs.readFileSync(path.join(__dirname, '../../app/(tabs)/journal.tsx'), 'utf8');
    expect(journalTab).toMatch(/lifestyle-journal-qa-u1-seed-present/);
    const journalIndex = fs.readFileSync(path.join(__dirname, '../../app/journal/index.tsx'), 'utf8');
    expect(journalIndex).toMatch(/qaJournalCommit/);
    expect(journalIndex).toMatch(/stashQaJournalCommitBody/);
    const nativeIntent = fs.readFileSync(path.join(__dirname, '../../app/+native-intent.tsx'), 'utf8');
    expect(nativeIntent).toMatch(/onboarding\/lifestyle\/restore/);
    expect(nativeIntent).toMatch(/qaRestore=1/);
    expect(nativeIntent).toMatch(/\(tabs\)\/journal/);
    const rootLayout = fs.readFileSync(path.join(__dirname, '../../app/_layout.tsx'), 'utf8');
    expect(rootLayout).toMatch(/qaOnboardingGateRestore/);
    expect(smoke).toMatch(/assert-habit-hub/);
    expect(smoke).toMatch(/assert-habit-trackers/);
    const goalsTab = fs.readFileSync(path.join(__dirname, '../../app/(tabs)/goals.tsx'), 'utf8');
    expect(goalsTab).toMatch(/habit-hub-scroll/);
  });

  test('MasterpieceCard utilise Reanimated', () => {
    const src = fs.readFileSync(
      path.join(__dirname, '../design-system/masterpiece/MasterpieceCard.tsx'),
      'utf8',
    );
    expect(src).toMatch(/FadeInDown/);
  });

  test('6 thèmes sémantiques catalogue', () => {
    const { assertAllMasterpieceSemanticThemes } = require('../design-system/masterpiece/semanticTokens');
    assertAllMasterpieceSemanticThemes();
  });

  (nodeSqliteAvailable() ? test : test.skip)('héritage R4 étoiles inchangé (régression)', () => {
    expect(fs.existsSync(path.join(__dirname, 'v1-lifestyle-04-r4.test.ts'))).toBe(true);
  });
});