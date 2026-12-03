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
  test('manifest + planche contact', () => {
    const manifest = path.join(ROOT, 'assets/kingdom/prepared/sprite-manifest.json');
    const sheet = path.join(ROOT, 'assets/art-direction/v1-10h-prepared-contact-sheet.png');
    expect(fs.existsSync(manifest)).toBe(true);
    expect(fs.existsSync(sheet)).toBe(true);
    const entries = JSON.parse(fs.readFileSync(manifest, 'utf8')).entries as { file: string; width: number }[];
    expect(entries.length).toBeGreaterThanOrEqual(25);
    for (const id of ['hero_ranger', 'hero_guardian', 'hero_sage', 'hero_artisan', 'enemy_mist_wolf']) {
      const row = entries.find((e) => e.file.includes(id));
      expect(row?.width).toBeGreaterThanOrEqual(48);
    }
  });

  test('KenneySpriteImage sans scale interne', () => {
    const src = fs.readFileSync(path.join(ROOT, 'src/design-system/art/KenneySpriteImage.tsx'), 'utf8');
    expect(src).not.toMatch(/scaleX|scaleY/);
    expect(src).toMatch(/resizeMode=.contain/);
  });

  test('prepare_eloria_sprites.py présent', () => {
    expect(fs.existsSync(path.join(ROOT, 'scripts/prepare_eloria_sprites.py'))).toBe(true);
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

  test('mist_wolf source préparée (pas kenney épée)', () => {
    const src = fs.readFileSync(path.join(ROOT, 'src/data/content/kingdomAssets.ts'), 'utf8');
    expect(src).toMatch(/prepared\/enemy_mist_wolf\.png/);
    const manifest = JSON.parse(
      fs.readFileSync(path.join(ROOT, 'assets/kingdom/prepared/sprite-manifest.json'), 'utf8'),
    );
    const wolf = manifest.entries.find((e: { id: string }) => e.id === 'enemy_mist_wolf');
    expect(wolf?.author).toMatch(/wolf/i);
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
  test('sync-capture-metadata-hashes + statuts', () => {
    expect(fs.existsSync(path.join(ROOT, 'scripts/sync-capture-metadata-hashes.mjs'))).toBe(true);
    const meta = JSON.parse(fs.readFileSync(path.join(ROOT, 'qa/visual/capture-metadata.json'), 'utf8'));
    expect(meta.provenance?.note).toBeTruthy();
    expect(meta.shots?.every((s: { pngHash?: string }) => !!s.pngHash)).toBe(true);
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