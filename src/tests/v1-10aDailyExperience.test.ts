import * as fs from 'fs';
import * as path from 'path';

describe('V1-10A — lot A navigation & scroll', () => {
  test('combat reprise — active seulement, pas outcome', () => {
    const src = fs.readFileSync(path.join(__dirname, '../../app/(tabs)/adventure.tsx'), 'utf8');
    expect(src).toMatch(/const combatResume = kingdom\.combat\.active/);
    expect(src).toMatch(/combatResumeHref/);
  });

  test('forge — contenu scrollable', () => {
    const src = fs.readFileSync(path.join(__dirname, '../../app/kingdom/forge.tsx'), 'utf8');
    expect(src).toMatch(/ScrollView/);
  });

  test('remparts — route dédiée', () => {
    const adv = fs.readFileSync(path.join(__dirname, '../../app/(tabs)/adventure.tsx'), 'utf8');
    expect(adv).toMatch(/\/kingdom\/remparts/);
    expect(fs.existsSync(path.join(__dirname, '../../app/kingdom/remparts.tsx'))).toBe(true);
    const layout = fs.readFileSync(path.join(__dirname, '../../app/_layout.tsx'), 'utf8');
    expect(layout).toMatch(/kingdom\/remparts/);
  });
});

describe('V1-10A — lot B en-tête partagé', () => {
  test('TabWalletTitleBar — or + éclats', () => {
    const src = fs.readFileSync(path.join(__dirname, '../design-system/ux/TabWalletTitleBar.tsx'), 'utf8');
    expect(src).toMatch(/goldBalance/);
    expect(src).toMatch(/shardBalance/);
  });

  test('accueil — pas de niveau RPG', () => {
    const camp = fs.readFileSync(path.join(__dirname, '../../app/(tabs)/camp.tsx'), 'utf8');
    expect(camp).not.toMatch(/Nv\./);
    expect(camp).not.toMatch(/profile\?\.pseudo/);
    expect(camp).toMatch(/TabWalletTitleBar/);
  });

  test('onglets principaux — header portefeuille', () => {
    for (const tab of ['goals.tsx', 'adventure.tsx', 'character.tsx', 'stats.tsx']) {
      const src = fs.readFileSync(path.join(__dirname, `../../app/(tabs)/${tab}`), 'utf8');
      expect(src).toMatch(/TabWalletTitleBar/);
    }
  });
});

describe('V1-10A — lot C divers & calendriers', () => {
  test('MonthlyCalendar — trackers divers/alcool/sans écran/sport/vape/porn', () => {
    for (const file of [
      'DiversTracker.tsx',
      'AlcoholTracker.tsx',
      'ScreenFreeTracker.tsx',
      'SportTracker.tsx',
      'VapeTracker.tsx',
      'PornTracker.tsx',
    ]) {
      const src = fs.readFileSync(path.join(__dirname, `../design-system/${file}`), 'utf8');
      expect(src).toMatch(/TrackerMonthCalendarSection|MonthlyCalendar/);
    }
  });
});


describe('V1-10A — lot E héros', () => {
  test('paper doll — layout 2|centre|2', () => {
    const src = fs.readFileSync(path.join(__dirname, '../design-system/hero/HeroPaperDoll.tsx'), 'utf8');
    expect(src).toMatch(/bodyRow/);
    expect(src).toMatch(/feetRow/);
    expect(src).toMatch(/Math\.max\(130/);
  });

  test('arbre — centres de nœuds uniques', () => {
    const src = fs.readFileSync(path.join(__dirname, '../design-system/hero/HeroSkillTreeGrid.tsx'), 'utf8');
    expect(src).toMatch(/nodeCentersById/);
    expect(src).not.toMatch(/anchors\[n\.id\]/);
  });

  test('inventaire — filtres icônes', () => {
    const src = fs.readFileSync(path.join(__dirname, '../design-system/hero/HeroInventairePanel.tsx'), 'utf8');
    expect(src).toMatch(/accessibilityLabel/);
    expect(src).toMatch(/GameIcon/);
    expect(src).toMatch(/filter_potions/);
  });
});

describe('V1-10A — lot G validation visuelle', () => {
  test('harness QA toujours montable', () => {
    const src = fs.readFileSync(path.join(__dirname, '../qa/VisualQaHarness.tsx'), 'utf8');
    expect(src).toMatch(/VisualQaScreenId/);
  });
});