import fs from 'fs';
import path from 'path';
import { migrate } from '../data/db/client';
import { heroSprite, enemySprite, KENNEY } from '../data/content/kingdomAssets';
import { getBilanPeriodOverviewKpis, sumScreenFreeOverlapSecInLogicalWindow } from '../domain/services/bilanAdvancedService';
import { resolveToday } from '../domain/services/bilanAdvancedService';
import * as profileRepo from '../data/db/repositories/profileRepo';
import { nodeSqliteAvailable, openNodeSqliteDb } from './helpers/nodeSqliteDb';

const ROOT = path.join(__dirname, '../..');
const suite = nodeSqliteAvailable() ? describe : describe.skip;

const TZ = 'Europe/Paris';
const bilanOpts = (nowIso: string) => ({ timeZone: TZ, dayStartHour: 4, now: new Date(nowIso) });

describe('V1-10H — H01 sprites préparés', () => {
  test('manifest v1-10h-r1 + 4 planches contact', () => {
    const manifest = path.join(ROOT, 'assets/kingdom/prepared/sprite-manifest.json');
    expect(fs.existsSync(manifest)).toBe(true);
    for (const name of [
      'v1-10h-r1-heroes.png',
      'v1-10h-r1-enemies.png',
      'v1-10h-r1-buildings.png',
      'v1-10h-r1-equipment.png',
    ]) {
      expect(fs.existsSync(path.join(ROOT, 'assets/art-direction', name))).toBe(true);
    }
    const parsed = JSON.parse(fs.readFileSync(manifest, 'utf8')) as {
      version: string;
      entries: { file: string; width: number; semantic?: string }[];
    };
    expect(parsed.version).toBe('v1-10h-r1');
    expect(parsed.entries.length).toBeGreaterThanOrEqual(25);
    for (const id of ['hero_ranger', 'hero_guardian', 'hero_sage', 'hero_artisan', 'enemy_mist_wolf']) {
      const row = parsed.entries.find((e) => e.file.includes(id));
      expect(row?.width).toBeGreaterThanOrEqual(48);
    }
    const wolf = parsed.entries.find((e) => e.file.includes('enemy_mist_wolf'));
    const boss = parsed.entries.find((e) => e.file.includes('enemy_boss_sprite'));
    expect(wolf?.semantic).toBe('loup');
    expect(boss?.semantic).toBe('boss');
  });

  test('KenneySpriteImage sans scale interne', () => {
    const src = fs.readFileSync(path.join(ROOT, 'src/design-system/art/KenneySpriteImage.tsx'), 'utf8');
    expect(src).not.toMatch(/scaleX|scaleY/);
    expect(src).toMatch(/resizeMode=.contain/);
  });

  test('prepare_eloria_sprites.py — sélection explicite (pas pick_wolf_frame)', () => {
    const src = fs.readFileSync(path.join(ROOT, 'scripts/prepare_eloria_sprites.py'), 'utf8');
    expect(fs.existsSync(path.join(ROOT, 'scripts/prepare_eloria_sprites.py'))).toBe(true);
    expect(src).not.toMatch(/pick_wolf_frame/);
    expect(src).not.toMatch(/score = tw \* th/);
  });
});

describe('V1-10H — H02 créatures et classes', () => {
  test('quatre héros distincts', () => {
    const ids = ['rodeur', 'gardien', 'sage', 'artisan'] as const;
    const sprites = ids.map((c) => JSON.stringify(heroSprite(c)));
    expect(new Set(sprites).size).toBe(4);
  });

  test('mist_wolf ≠ thorn fallback', () => {
    expect(enemySprite('mist_wolf')).not.toEqual(enemySprite('thorn_guardian'));
    expect(enemySprite('mist_wolf')).toEqual(KENNEY.enemyWolf);
  });

  test('foe_09 slot dédié (neufième palier)', () => {
    expect(enemySprite('dune_foe_09')).toEqual(KENNEY.enemySprite09);
    expect(enemySprite('forest_ancientbramble')).toEqual(KENNEY.enemySprite09);
  });

  test('mist_wolf ≠ boss · mapping régional foe_03', () => {
    const src = fs.readFileSync(path.join(ROOT, 'src/data/content/kingdomAssets.ts'), 'utf8');
    expect(src).toMatch(/prepared\/enemy_mist_wolf\.png/);
    expect(enemySprite('mist_wolf')).not.toEqual(enemySprite('forest_mist_sovereign'));
    expect(enemySprite('dune_foe_03')).toEqual(enemySprite('forest_mistwisp'));
    expect(JSON.stringify(enemySprite('dune_sovereign'))).toEqual(JSON.stringify(enemySprite('forest_mist_sovereign')));
  });
});

describe('V1-10H — H03 paper doll slots cohérents', () => {
  test('HeroPaperDoll — taille unique par emplacement', () => {
    const src = fs.readFileSync(path.join(ROOT, 'src/design-system/hero/HeroPaperDoll.tsx'), 'utf8');
    expect(src).not.toMatch(/slotCompact/);
    expect(src).toMatch(/renderSlot\('hand'\)/);
  });
});

describe('V1-10H — H09 arbre compétences', () => {
  test('ultime aligné sous spé 4 (pas centré)', () => {
    const src = fs.readFileSync(path.join(ROOT, 'src/design-system/hero/HeroSkillTreeGrid.tsx'), 'utf8');
    expect(src).toMatch(/nodeUltimate/);
    expect(src).toMatch(/connectorUltimateStem/);
    expect(src).not.toMatch(/connectorSoloLeft/);
  });
});

describe('V1-10H — H00 captures metadata', () => {
  test('sync-capture-metadata-hashes + SC01/SC05 honnêtes', () => {
    expect(fs.existsSync(path.join(ROOT, 'scripts/sync-capture-metadata-hashes.mjs'))).toBe(true);
    const meta = JSON.parse(fs.readFileSync(path.join(ROOT, 'qa/visual/capture-metadata.json'), 'utf8'));
    expect(meta.provenance?.note || meta.provenance?.sc01_sc05_note).toBeTruthy();
    expect(meta.shots?.every((s: { pngHash?: string }) => !!s.pngHash)).toBe(true);
    const sc = (meta.shots ?? []).filter((s: { captureId: string }) => s.captureId === 'SC01' || s.captureId === 'SC05');
    expect(sc.length).toBeGreaterThanOrEqual(4);
    for (const shot of sc) {
      expect(shot.captureGitSha ?? shot.gitSha).toBeTruthy();
      expect(shot.assertions).toContain('visual-qa-ready');
      expect(shot.assertions).toContain('scroll-marker-missing');
      expect(shot.captureStatus).toBe('historical');
    }
  });
});

suite('V1-10H — H00-B tuile Sans écran overlap', () => {
  test('tuile période utilise overlap (720 min)', async () => {
    const t = await openNodeSqliteDb();
    await migrate(t.db);
    await profileRepo.upsertProfile(t.db, {
      id: 'h00',
      pseudo: 'H00',
      classId: 'rodeur',
      tone: 'fantasy',
      dayStartHour: 4,
      timezone: TZ,
      createdAt: '2026-03-11T12:00:00.000Z',
      onboardingDone: true,
    });
    await t.db.runAsync(
      `INSERT INTO challenge_sessions (id, type, state, started_utc, ended_utc, duration_sec, user_confirmed, created_at, updated_at)
       VALUES ('sc-h00-a', 'no_screen', 'completed', '2026-03-11T08:00:00.000Z', '2026-03-11T14:00:00.000Z', 21600, 1, '2026-03-11T14:00:00.000Z', '2026-03-11T14:00:00.000Z'),
              ('sc-h00-b', 'no_screen', 'completed', '2026-03-11T15:00:00.000Z', '2026-03-11T21:00:00.000Z', 21600, 1, '2026-03-11T21:00:00.000Z', '2026-03-11T21:00:00.000Z')`,
    );
    const tiles = await getBilanPeriodOverviewKpis(t.db, '7d', '2026-03-11', bilanOpts('2026-03-11T22:00:00.000Z'));
    const tile = tiles.find((x) => x.categoryId === 'sans_ecran');
    expect(tile?.value).toBe('720 min');
    t.close();
  });

  test('session traversant frontière période — overlap partiel', async () => {
    const t = await openNodeSqliteDb();
    await migrate(t.db);
    await profileRepo.upsertProfile(t.db, {
      id: 'h00b',
      pseudo: 'H00B',
      classId: 'rodeur',
      tone: 'fantasy',
      dayStartHour: 4,
      timezone: TZ,
      createdAt: '2026-03-10T12:00:00.000Z',
      onboardingDone: true,
    });
    await t.db.runAsync(
      `INSERT INTO challenge_sessions (id, type, state, started_utc, ended_utc, duration_sec, user_confirmed, created_at, updated_at)
       VALUES ('sc-long-h', 'no_screen', 'completed', '2026-03-10T22:00:00.000Z', '2026-03-12T10:00:00.000Z', 129600, 1, '2026-03-12T10:00:00.000Z', '2026-03-12T10:00:00.000Z')`,
    );
    const opts = bilanOpts('2026-03-12T12:00:00.000Z');
    const ctx = await resolveToday(t.db, opts);
    const sec = await sumScreenFreeOverlapSecInLogicalWindow(t.db, '2026-03-11', '2026-03-11', ctx);
    expect(Math.floor(sec / 60)).toBe(1440);
    t.close();
  });
});

describe('V1-10H — H10 documentation', () => {
  test('registre art assets v1-10h', () => {
    expect(fs.existsSync(path.join(ROOT, 'docs/art-assets-v1-10h.md'))).toBe(true);
  });
});