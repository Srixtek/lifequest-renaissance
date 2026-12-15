import { normalizeHomeLayout as normHome } from '../domain/services/lifestyleHomeLayoutService';
import { projectJournalEntries } from '../domain/services/journalProjection';
import { LIFESTYLE_ACHIEVEMENT_STAR_REWARDS_STABLE_V2 } from '../domain/economy/lifestyleAchievementStarRewardsStable';
import { LIFESTYLE_ACHIEVEMENT_BY_ID } from '../data/content/lifestyleAchievementsCatalog';

const describeIf = process.env.JEST_LIFESTYLE_PRODUCT === '1' ? describe : describe.skip;

describeIf('LIFESTYLE 05 M6 — paramètres & corrections M5', () => {
  test('home layout — raccourcis vides autorisés, sections dédupliquées', () => {
    const layout = normHome({
      sectionOrder: ['chronos', 'chronos', 'habits'],
      hiddenSections: [],
      shortcutIds: [],
      detailLevel: 'compact',
    });
    expect(layout.shortcutIds).toEqual([]);
    expect(layout.sectionOrder.filter((id) => id === 'chronos')).toHaveLength(1);
    expect(layout.detailLevel).toBe('compact');
  });

  test('journal — montant registre sur entrée points', () => {
    const events = projectJournalEntries([
      {
        kind: 'tracker',
        id: 'sport:s1',
        title: 'Marche',
        at: '2024-01-01T10:00:00Z',
        evidenceKey: 'sport_session:s1',
      },
      {
        kind: 'points',
        id: 'p1',
        title: '+999 points',
        at: '2024-01-01T10:01:00Z',
        evidenceKey: 'sport_session:s1',
        pointsAmount: 5,
      },
    ]);
    expect(events.find((e) => e.id === 'sport:s1')?.stars).toBe(5);
  });

  test('succès M6 — récompenses stables nouveaux paliers durée', () => {
    for (const id of ['vape_best_24h', 'vape_best_168h', 'porn_best_24h', 'porn_best_168h']) {
      expect(LIFESTYLE_ACHIEVEMENT_STAR_REWARDS_STABLE_V2[id]).toBeGreaterThan(0);
      expect(LIFESTYLE_ACHIEVEMENT_BY_ID[id]).toBeDefined();
    }
  });

  test('CI M6 — versionCode ≥ 1121', () => {
    const fs = require('fs');
    const path = require('path');
    const wf = fs.readFileSync(
      path.join(__dirname, '../../.github/workflows/android-internal-qa.yml'),
      'utf8',
    );
    expect(Number(wf.match(/INTERNAL_QA_VERSION_CODE_LIFESTYLE: '(\d+)'/)![1])).toBeGreaterThanOrEqual(1121);
    expect(wf).toMatch(/masterpiece-m6-qa/);
  });
});