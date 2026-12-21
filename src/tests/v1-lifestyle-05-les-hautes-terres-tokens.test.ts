import fs from 'fs';
import path from 'path';
import {
  applyHautesTerresNocturneSemantic,
  HAUTES_TERRES_NOCTURNE,
  mixToward,
} from '../design-system/masterpiece/nocturne/hautesTerresSemantic';
import {
  assertAllMasterpieceSemanticThemes,
  buildMasterpieceSemanticTokens,
} from '../design-system/masterpiece/semanticTokens';
import {
  hautesTerresElevation,
  hautesTerresRhythm,
  masterpieceElevationForDa,
  masterpieceRhythmForDa,
  MASTERPIECE_THEME_IDS,
} from '../design-system/masterpiece/tokens';
import { tierCapDurationSec } from '../design-system/masterpiece/MasterpieceChronoDial';

const run = process.env.JEST_LIFESTYLE_PRODUCT === '1';
const describeIf = run ? describe : describe.skip;

describeIf('Les Hautes Terres — jetons nocturne', () => {
  test('rhythm & elevation pilote', () => {
    expect(hautesTerresRhythm.screenPaddingH).toBe(17);
    expect(hautesTerresRhythm.inlineGap).toBe(10);
    expect(hautesTerresElevation.cardRadius).toBe(18);
    expect(masterpieceRhythmForDa('nocturne')).toBe(hautesTerresRhythm);
    expect(masterpieceElevationForDa('nocturne').cardRadius).toBe(18);
  });

  test('blend 6 thèmes — reward & canvas proches cibles', () => {
    for (const id of MASTERPIECE_THEME_IDS) {
      const blended = applyHautesTerresNocturneSemantic(buildMasterpieceSemanticTokens(id));
      expect(blended.accent.reward.toLowerCase()).toMatch(/^#[0-9a-f]{6}$/);
      expect(blended.border.subtle).toBe(HAUTES_TERRES_NOCTURNE.lineSubtle);
      const canvas = parseInt(blended.surface.canvas.slice(1, 3), 16);
      expect(canvas).toBeLessThan(40);
    }
    assertAllMasterpieceSemanticThemes();
  });

  test('mixToward — extrêmes', () => {
    expect(mixToward('#ffffff', '#000000', 0)).toBe('#ffffff');
    expect(mixToward('#ffffff', '#000000', 1)).toBe('#000000');
  });

  test('tierCapDurationSec — palier cohérent', () => {
    expect(tierCapDurationSec({ progress: 0.5, remainingSec: 900 })).toBe(1800);
  });

  test('bilan 90d + synthèse Hautes Terres', () => {
    const period = fs.readFileSync(
      path.join(__dirname, '../domain/services/bilanAnalyticsService.ts'),
      'utf8',
    );
    expect(period).toMatch(/'90d'/);
    const synth = fs.readFileSync(
      path.join(__dirname, '../domain/services/bilanHautesTerresSynthService.ts'),
      'utf8',
    );
    expect(synth).toMatch(/loadBilanHautesTerresSynth/);
    const { longestActiveStreak } = require('../domain/services/bilanHautesTerresSynthService');
    expect(longestActiveStreak(['2026-01-01', '2026-01-02'], new Set(['2026-01-01']))).toBe(1);
  });

  test('tab bar + wordmark pilote', () => {
    const layout = fs.readFileSync(path.join(__dirname, '../../app/(tabs)/_layout.tsx'), 'utf8');
    expect(layout).toMatch(/#0e2026/);
    const titleBar = fs.readFileSync(
      path.join(__dirname, '../design-system/ux/TabWalletTitleBar.tsx'),
      'utf8',
    );
    expect(titleBar).toMatch(/LifeQuestWordmark/);
    expect(titleBar).toMatch(/showBrandWordmark/);
    const camp = fs.readFileSync(path.join(__dirname, '../../app/(tabs)/camp.tsx'), 'utf8');
    expect(camp).toMatch(/showBrandWordmark=\{daVariant === 'nocturne'\}/);
    const wordmark = fs.readFileSync(
      path.join(__dirname, '../design-system/masterpiece/LifeQuestWordmark.tsx'),
      'utf8',
    );
    expect(wordmark).toMatch(/lifestyle-wordmark/);
  });

  test('missions compact — groupe Accueil nocturne', () => {
    const camp = fs.readFileSync(path.join(__dirname, '../../app/(tabs)/camp.tsx'), 'utf8');
    expect(camp).toMatch(/variant="compact"/);
    const group = fs.readFileSync(
      path.join(__dirname, '../design-system/masterpiece/MasterpieceMissionListGroup.tsx'),
      'utf8',
    );
    expect(group).toMatch(/sortDailyCardsForCompactGroup/);
  });

  test('HautesTerresHeroArt — testID décoratif', () => {
    const art = fs.readFileSync(
      path.join(__dirname, '../design-system/art/HautesTerresHeroArt.tsx'),
      'utf8',
    );
    expect(art).toMatch(/lifestyle-camp-hero-art/);
    expect(art).toMatch(/accessibilityElementsHidden/);
    expect(art).toMatch(/importantForAccessibility="no-hide-descendants"/);
  });
});