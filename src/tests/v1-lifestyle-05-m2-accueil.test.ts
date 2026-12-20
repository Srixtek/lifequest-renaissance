import fs from 'fs';
import path from 'path';
import { computeCampChronoProjection } from '../domain/services/campChronoProjection';

const run = process.env.JEST_LIFESTYLE_PRODUCT === '1';
const describeIf = run ? describe : describe.skip;

describeIf('LIFESTYLE 05 M2 — Accueil chronos & ergonomie', () => {
  test('projection palier vape — next progress > 0 avec session active', () => {
    const startedAt = new Date(Date.now() - 15 * 60 * 1000).toISOString();
    const p = computeCampChronoProjection({
      kind: 'vape',
      startedAt,
      nowMs: Date.now(),
      stepsPending: 0,
      claimedSteps: {},
      timeFormat: 'vape',
    });
    expect(p).not.toBeNull();
    expect(p!.elapsedSec).toBeGreaterThan(0);
    expect(p!.next?.progress).toBeGreaterThan(0);
    expect(p!.next?.progress).toBeLessThan(1);
  });

  test('CampChronoSummaries — cartes MASTERPIECE + projection', () => {
    const src = fs.readFileSync(
      path.join(__dirname, '../design-system/CampChronoSummaries.tsx'),
      'utf8',
    );
    expect(src).toMatch(/MasterpieceCampChronoCard/);
    expect(src).toMatch(/computeCampChronoProjection/);
    expect(src).toMatch(/visibleRows/);
    expect(src).toMatch(/pendingClaims > 0/);
    expect(src).toMatch(/onHasVisibleContent/);
    expect(src).toMatch(/visibleRows\.length === 0[\s\S]*return null/);
  });

  test('composants M2 — hero, anneau SVG, actions DS', () => {
    const hautesTerresHero = fs.readFileSync(
      path.join(__dirname, '../design-system/masterpiece/HautesTerresHomeHero.tsx'),
      'utf8',
    );
    expect(hautesTerresHero).toMatch(/lifestyle-camp-hero/);
    expect(hautesTerresHero).toMatch(/HautesTerresHeroArt/);
    expect(hautesTerresHero).toMatch(/FadeInDown/);

    const legacyHero = fs.readFileSync(
      path.join(__dirname, '../design-system/masterpiece/MasterpieceHomeHero.tsx'),
      'utf8',
    );
    expect(legacyHero).toMatch(/lifestyle-camp-hero/);

    const progressRing = fs.readFileSync(
      path.join(__dirname, '../design-system/masterpiece/MasterpieceChronoProgressRing.tsx'),
      'utf8',
    );
    const dial = fs.readFileSync(
      path.join(__dirname, '../design-system/masterpiece/MasterpieceChronoDial.tsx'),
      'utf8',
    );
    expect(dial).toMatch(/lifestyle-camp-chrono-dial/);
    expect(dial).toMatch(/tabular-nums/);

    const chronoCard = fs.readFileSync(
      path.join(__dirname, '../design-system/masterpiece/MasterpieceCampChronoCard.tsx'),
      'utf8',
    );
    expect(chronoCard).toMatch(/MasterpieceChronoDial/);
    expect(progressRing).toMatch(/react-native-svg/);
    expect(progressRing).toMatch(/semantic\.accent\.reward/);

    const quick = fs.readFileSync(path.join(__dirname, '../design-system/LifestyleQuickActions.tsx'), 'utf8');
    expect(quick).toMatch(/MasterpieceFilterChip/);
    expect(quick).toMatch(/lifestyle-quick-actions/);

    const camp = fs.readFileSync(path.join(__dirname, '../../app/(tabs)/camp.tsx'), 'utf8');
    expect(camp).toMatch(/HautesTerresHomeHero/);
    expect(camp).toMatch(/lifestyle-camp-scroll/);
    expect(camp).toMatch(/chronoSectionVisible/);
  });

  test('CI — versionCode M2 > 1115', () => {
    const wf = fs.readFileSync(
      path.join(__dirname, '../../.github/workflows/android-internal-qa.yml'),
      'utf8',
    );
    const m = wf.match(/INTERNAL_QA_VERSION_CODE_LIFESTYLE: '(\d+)'/);
    expect(m).not.toBeNull();
    expect(Number(m![1])).toBeGreaterThan(1115);
  });
});