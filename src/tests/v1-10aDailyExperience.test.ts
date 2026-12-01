import * as fs from 'fs';
import * as path from 'path';
import { migrate } from '../data/db/client';
import { DIVERS_ACTIVITY_IDS } from '../data/content/diversActivities';
import {
  confirmDiversActivity,
  DIVERS_MAX_CONFIRMATIONS_PER_DAY,
  getDiversDashboard,
} from '../domain/services/diversTrackerService';
import { nodeSqliteAvailable, openNodeSqliteDb, type TestDb } from './helpers/nodeSqliteDb';

const describeIf = nodeSqliteAvailable() ? describe : describe.skip;
const TZ = 'Europe/Paris';
const at = (iso: string) => new Date(iso);
const opts = { timeZone: TZ, dayStartHour: 4, now: at('2026-03-11T12:00:00.000Z') };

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
  test('SharedWalletHeader — or + éclats', () => {
    const src = fs.readFileSync(path.join(__dirname, '../design-system/ux/SharedWalletHeader.tsx'), 'utf8');
    expect(src).toMatch(/goldBalance/);
    expect(src).toMatch(/shardBalance/);
  });

  test('accueil — pas de niveau RPG', () => {
    const camp = fs.readFileSync(path.join(__dirname, '../../app/(tabs)/camp.tsx'), 'utf8');
    expect(camp).not.toMatch(/Nv\./);
    expect(camp).toMatch(/SharedWalletHeader/);
  });

  test('onglets principaux — header portefeuille', () => {
    for (const tab of ['goals.tsx', 'adventure.tsx', 'character.tsx', 'stats.tsx']) {
      const src = fs.readFileSync(path.join(__dirname, `../../app/(tabs)/${tab}`), 'utf8');
      expect(src).toMatch(/SharedWalletHeader/);
    }
  });
});

describe('V1-10A — lot C divers & calendriers', () => {
  test('MonthlyCalendar — trackers divers/alcool/sans écran', () => {
    for (const file of ['DiversTracker.tsx', 'AlcoholTracker.tsx', 'ScreenFreeTracker.tsx']) {
      const src = fs.readFileSync(path.join(__dirname, `../design-system/${file}`), 'utf8');
      expect(src).toMatch(/TrackerMonthCalendarSection|MonthlyCalendar/);
    }
  });
});

describeIf('V1-10A — limite Divers 3/jour (txn)', () => {
  let t: TestDb;
  beforeEach(async () => {
    t = await openNodeSqliteDb();
    await migrate(t.db);
  });
  afterEach(() => t.close());

  test('4e confirmation refusée dans la transaction', async () => {
    expect(DIVERS_MAX_CONFIRMATIONS_PER_DAY).toBe(3);
    const dash = await getDiversDashboard(t.db, opts);
    const catalog = [...DIVERS_ACTIVITY_IDS];
    for (let i = 0; i < 3; i++) {
      const act = catalog[i]!;
      const r = await confirmDiversActivity(t.db, act, `req-10a-${i}`, {
        ...opts,
        allowCatalog: true,
        explicitNew: i > 0,
      });
      expect(r.ok).toBe(true);
    }
    const fourth = await confirmDiversActivity(t.db, catalog[3]!, 'req-10a-4', {
      ...opts,
      allowCatalog: true,
      explicitNew: true,
    });
    expect(fourth.ok).toBe(false);
    if (!fourth.ok) expect(fourth.code).toBe('daily_limit');
  });
});

describe('V1-10A — lot E héros', () => {
  test('paper doll — colonnes 3', () => {
    const src = fs.readFileSync(path.join(__dirname, '../design-system/hero/HeroPaperDoll.tsx'), 'utf8');
    expect(src).toMatch(/threeCol/);
    expect(src).toMatch(/sideCol/);
  });

  test('arbre — centres de nœuds uniques', () => {
    const src = fs.readFileSync(path.join(__dirname, '../design-system/hero/HeroSkillTreeGrid.tsx'), 'utf8');
    expect(src).toMatch(/nodeCentersById/);
    expect(src).not.toMatch(/anchors\[n\.id\]/);
  });

  test('inventaire — filtres icônes', () => {
    const src = fs.readFileSync(path.join(__dirname, '../design-system/hero/HeroInventairePanel.tsx'), 'utf8');
    expect(src).toMatch(/accessibilityLabel/);
    expect(src).toMatch(/🧪/);
  });
});

describe('V1-10A — lot G validation visuelle', () => {
  test('harness QA toujours montable', () => {
    const src = fs.readFileSync(path.join(__dirname, '../qa/VisualQaHarness.tsx'), 'utf8');
    expect(src).toMatch(/VisualQaScreenId/);
  });
});