import fs from 'fs';
import path from 'path';
import { FORGE_EQUIPMENT } from '../data/content/forgeEquipmentCatalog';
import {
  EQUIPMENT_CATALOG_ART_MAP,
  assertEquipmentArtMapComplete,
} from '../design-system/art/equipment/equipmentCatalogArtMap';
import { enemySprite, KENNEY } from '../data/content/kingdomAssets';

const ROOT = path.join(__dirname, '../..');
const suite = describe;

suite('V1-10H-R3 — équipement & rendu RPG', () => {
  test('mapping explicite 31 IDs EquipmentItemArt', () => {
    expect(FORGE_EQUIPMENT).toHaveLength(31);
    expect(() => assertEquipmentArtMapComplete()).not.toThrow();
    expect(Object.keys(EQUIPMENT_CATALOG_ART_MAP)).toHaveLength(31);
  });

  test('prepare_eloria_sprites — extraction zip Kenney automatisée', () => {
    const src = fs.readFileSync(path.join(ROOT, 'scripts/prepare_eloria_sprites.py'), 'utf8');
    expect(src).toMatch(/ensure_kenney_sources_extracted/);
    expect(src).toMatch(/zipfile/);
  });

  test('CombatPanel — PV scène unique current/max', () => {
    const src = fs.readFileSync(path.join(ROOT, 'src/design-system/CombatPanel.tsx'), 'utf8');
    expect(src).toMatch(/inScene[\s\S]*\{current\}\/\{max\}/);
    expect(src).not.toMatch(/label=\{`\$\{combat\.heroHp\}`\}/);
  });

  test('harness Vite R3 sans SQLite obligatoire', () => {
    expect(fs.existsSync(path.join(ROOT, 'vite.visual.config.ts'))).toBe(true);
    expect(fs.existsSync(path.join(ROOT, 'visual-vite/main.tsx'))).toBe(true);
    const harness = fs.readFileSync(path.join(ROOT, 'src/qa/VisualQaHarness.tsx'), 'utf8');
    expect(harness).toMatch(/ForgeEquipmentFixturePanel/);
    expect(harness).toMatch(/equipment-grid/);
    expect(harness).toMatch(/combat-boss/);
  });

  test('qa:visual:current échoue sans capture current', () => {
    const src = fs.readFileSync(path.join(ROOT, 'scripts/qa-visual-current.mjs'), 'utf8');
    expect(src).toMatch(/process\.exit\(1\)/);
    expect(src).not.toMatch(/acceptable si pipeline non recapturé/);
  });

  test('enemy_sprite_09 tuile Kenney dédiée', () => {
    const manifest = path.join(ROOT, 'assets/kingdom/prepared/sprite-manifest.json');
    if (fs.existsSync(manifest)) {
      const parsed = JSON.parse(fs.readFileSync(manifest, 'utf8')) as { entries: { id: string }[] };
      const row = parsed.entries.find((e) => e.id === 'enemy_sprite_09');
      expect(row).toBeTruthy();
    }
    expect(enemySprite('dune_foe_09')).toEqual(KENNEY.enemySprite09);
    const img = path.join(ROOT, 'assets/kingdom/prepared/enemy_sprite_09.png');
    expect(fs.existsSync(img)).toBe(true);
    expect(fs.statSync(img).size).toBeGreaterThan(100);
  });
});