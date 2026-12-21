/**
 * MASTERPIECE REDEMPTION — Phase E (grille captures + sync store).
 */
import fs from 'fs';
import path from 'path';

const run = process.env.JEST_LIFESTYLE_PRODUCT === '1';
const describeIf = run ? describe : describe.skip;

describeIf('LIFESTYLE 05 redemption E — grille visuelle', () => {
  const root = path.join(__dirname, '../..');
  const smoke = fs.readFileSync(path.join(root, 'scripts/android-internal-smoke.sh'), 'utf8');
  const sync = fs.readFileSync(path.join(root, 'scripts/sync-masterpiece-redemption-store.mjs'), 'utf8');

  test('smoke capture 7 trackers + Phase E thèmes/paramètres', () => {
    expect(smoke).toMatch(/tracker-\$\{cat\}\.png/);
    expect(smoke).toMatch(/18-settings\.png/);
    expect(smoke).toMatch(/theme-\$\{slug\}\.png/);
    expect(smoke).toMatch(/ANDROID_INTERNAL_PHASE_E_CAPTURES/);
    expect(smoke).toMatch(/fail "Phase E theme tap/);
    expect(smoke).toMatch(/assert-testid-text lifestyle-active-theme-id/);
    expect(smoke).not.toMatch(/WARN Phase E theme tap/);
    expect(smoke).toMatch(/Fixture90j/);
    expect(smoke).toMatch(/assert-absent-contains "Enregistrement impossible"/);
    expect(smoke).toMatch(/pilot-nocturne-accueil\.png/);
    expect(smoke).toMatch(/pilot-nocturne-habitudes\.png/);
    expect(smoke).toMatch(/pilot-nocturne-bilan\.png/);
    expect(smoke).toMatch(/habits-week-list-root/);
    expect(smoke).toMatch(/bilan-hautes-terres-synth/);
  });

  test('sync store — maps Phase D paires + Phase E étendue', () => {
    expect(sync).toMatch(/comparatif-phase-e-/);
    expect(sync).toMatch(/tracker-vape-phase-e/);
    expect(sync).toMatch(/theme-emeraude-phase-e/);
    expect(sync).toMatch(/10-backup-phase-e/);
  });

  test('6 thèmes sémantiques (preuve hors émulateur si captures manquantes)', () => {
    const { MASTERPIECE_THEME_IDS } = require('../design-system/masterpiece/tokens');
    const { assertAllMasterpieceSemanticThemes } = require('../design-system/masterpiece/semanticTokens');
    expect(MASTERPIECE_THEME_IDS).toHaveLength(6);
    assertAllMasterpieceSemanticThemes();
  });

  test('fixture gate Phase B exportable', () => {
    const backup = path.join(root, 'qa/fixtures/lifestyle-redemption-gate.lqbackup');
    expect(fs.existsSync(backup)).toBe(true);
    expect(fs.statSync(backup).size).toBeGreaterThan(500);
  });
});