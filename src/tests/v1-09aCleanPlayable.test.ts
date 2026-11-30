import * as fs from 'fs';
import * as path from 'path';
import {
  buildLiveHeroStats,
  formatStatLine,
  previewHeroDamage,
  previewHeroHpMax,
} from '../design-system/hero/heroScreenModel';
import { HERO_BASE_HP } from '../data/content/kingdom';
import { getDiversDashboard } from '../domain/services/diversTrackerService';
import { nodeSqliteAvailable, openNodeSqliteDb, type TestDb } from './helpers/nodeSqliteDb';

describe('V1-09A — clean & playable (Lot A)', () => {
  test('stats héros alignées sur le snapshot combat (forge + compétences)', () => {
    const stats = buildLiveHeroStats(
      [{ catalogId: 'eq_dague_rustique', upgradeLevel: 1 }],
      { forgeLevel: 2, bastionLevel: 1, rempartsLevel: 0, trainingLevel: 0 },
      'rodeur',
      { attackBonus: 1, hpBonus: 2 },
    );
    expect(previewHeroHpMax(stats)).toBe(HERO_BASE_HP + 2 + (stats.bastionHpBonus ?? 0) + (stats.equipmentHp ?? 0));
    expect(previewHeroDamage(stats)).toBeGreaterThan(stats.baseDamage);
    expect(formatStatLine(stats)).toMatch(/dégâts/);
    expect(formatStatLine(stats)).toMatch(/PV combat/);
  });

  test('character — reset pendingSlot à la sortie de l’inventaire', () => {
    const src = fs.readFileSync(path.join(__dirname, '../../app/(tabs)/character.tsx'), 'utf8');
    expect(src).toMatch(/t !== 'inventaire'\) setPendingSlot\(null\)/);
    expect(src).toMatch(/skillBoard\?\.aggregatedEffect/);
  });

  test('camp — masque vape_sessions des priorités, chrono abstinence sur accueil', () => {
    const camp = fs.readFileSync(path.join(__dirname, '../../app/(tabs)/camp.tsx'), 'utf8');
    expect(camp).toMatch(/templateId !== 'vape_sessions'/);
    expect(camp).toMatch(/<VapeTracker abstinenceMode \/>/);
    expect(camp).toMatch(/priorityGoals/);
  });

  test('DailyQuestsBlock — chargement, erreur et retry', () => {
    const src = fs.readFileSync(path.join(__dirname, '../design-system/DailyQuestsBlock.tsx'), 'utf8');
    expect(src).toMatch(/Chargement des missions/);
    expect(src).toMatch(/Réessayer/);
    expect(src).toMatch(/Aucune mission proposée/);
  });

  test('Bilan — zéro vs null (courbe inclut 0, pas null)', () => {
    const charts = fs.readFileSync(path.join(__dirname, '../design-system/BilanCharts.tsx'), 'utf8');
    expect(charts).toMatch(/p\.value == null/);
    expect(charts).not.toMatch(/p\.value <= 0\) return/);
    const stats = fs.readFileSync(path.join(__dirname, '../../app/(tabs)/stats.tsx'), 'utf8');
    expect(stats).toMatch(/p\.value != null/);
  });
});

const diversSuite = nodeSqliteAvailable() ? describe : describe.skip;

diversSuite('V1-09A — Divers legacy ids', () => {
  let t: TestDb;
  const DAY = '2026-04-01';
  beforeEach(async () => {
    t = await openNodeSqliteDb();
    const iso = new Date().toISOString();
    await t.db.runAsync(
      `INSERT INTO divers_day_slots (local_date, slot0_activity_id, slot1_activity_id, replacements_used, created_at, updated_at)
       VALUES (?, 'legacy_removed_activity', 'also_gone', 0, ?, ?)`,
      DAY,
      iso,
      iso,
    );
  });
  afterEach(() => t.close());

  test('répare les activités inconnues dans les slots du jour', async () => {
    const dash = await getDiversDashboard(t.db, { now: new Date(`${DAY}T10:00:00.000Z`), timeZone: 'Europe/Paris' });
    expect(dash.suggestions.length).toBe(2);
    expect(dash.suggestions.every((s) => s.activity)).toBe(true);
  });
});

describe('V1-09A — royaume grille 2×2', () => {
  test('adventure — navigation principale par grille', () => {
    const adv = fs.readFileSync(path.join(__dirname, '../../app/(tabs)/adventure.tsx'), 'utf8');
    expect(adv).toMatch(/KingdomZoneGrid/);
    expect(adv).not.toMatch(/<KingdomScene/);
  });
});

describe('V1-09A — combat journal', () => {
  test('journal replié par défaut', () => {
    const src = fs.readFileSync(path.join(__dirname, '../design-system/CombatPanel.tsx'), 'utf8');
    expect(src).toMatch(/logCollapsed/);
    expect(src).toMatch(/\(déplier\)/);
  });
});