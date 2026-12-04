import fs from 'fs';
import path from 'path';
import { FORGE_EQUIPMENT } from '../data/content/forgeEquipmentCatalog';
import {
  EQUIPMENT_CATALOG_ART_MAP,
  assertEquipmentArtMapComplete,
} from '../design-system/art/equipment/equipmentCatalogArtMap';

const ROOT = path.join(__dirname, '../..');
const suite = describe;

suite('V1-10H-R4 — polish visuel RPG', () => {
  test('EquipmentItemArt — familles distinctes (equipmentFamilyArt)', () => {
    expect(FORGE_EQUIPMENT).toHaveLength(31);
    expect(() => assertEquipmentArtMapComplete()).not.toThrow();
    const familySrc = fs.readFileSync(
      path.join(ROOT, 'src/design-system/art/equipment/equipmentFamilyArt.tsx'),
      'utf8',
    );
    expect(familySrc).toMatch(/DaggerArt|SwordArt|BowArt|MaceArt|LanceArt/);
    const itemSrc = fs.readFileSync(
      path.join(ROOT, 'src/design-system/art/equipment/EquipmentItemArt.tsx'),
      'utf8',
    );
    expect(itemSrc).toMatch(/EquipmentFamilyArt/);
    expect(itemSrc).not.toMatch(/SlotSilhouette/);
    const families = new Set(Object.values(EQUIPMENT_CATALOG_ART_MAP).map((m) => m.family));
    expect(families.size).toBeGreaterThanOrEqual(20);
  });

  test('harness forge — ForgeEquipmentPanel prod (pas uniquement fixture)', () => {
    const harness = fs.readFileSync(path.join(ROOT, 'src/qa/VisualQaHarness.tsx'), 'utf8');
    expect(harness).toMatch(/ForgeEquipmentPanel/);
    expect(harness).toMatch(/resolvePreviewDashboard/);
    const panel = fs.readFileSync(path.join(ROOT, 'src/design-system/ForgeEquipmentPanel.tsx'), 'utf8');
    expect(panel).toMatch(/CombatPotionArt/);
  });

  test('fixture héros — XP niveau 6 cohérent (pas 120/100)', () => {
    const fixtures = fs.readFileSync(path.join(ROOT, 'src/qa/visualFixtures.ts'), 'utf8');
    expect(fixtures).toMatch(/level: 6/);
    expect(fixtures).toMatch(/inLevelXp: 42/);
    expect(fixtures).not.toMatch(/inLevelXp: 120/);
  });

  test('combat — sprites plus grands (layout + boss scale)', () => {
    const layout = fs.readFileSync(path.join(ROOT, 'src/design-system/combatVisualLayout.ts'), 'utf8');
    expect(layout).toMatch(/0\.38/);
    const fighter = fs.readFileSync(path.join(ROOT, 'src/design-system/art/CombatFighterArt.tsx'), 'utf8');
    expect(fighter).toMatch(/boss \? 1\.18/);
  });

  test('qa:visual:current — empreinte sources rendu', () => {
    const src = fs.readFileSync(path.join(ROOT, 'scripts/qa-visual-current.mjs'), 'utf8');
    expect(src).toMatch(/computeVisualRenderFingerprint/);
    expect(fs.existsSync(path.join(ROOT, 'scripts/visual-render-fingerprint.mjs'))).toBe(true);
    expect(fs.existsSync(path.join(ROOT, 'scripts/visual-r4-capture.mjs'))).toBe(true);
  });

  test('paper doll — libellés Casque/Arme/Talisman', () => {
    const model = fs.readFileSync(path.join(ROOT, 'src/design-system/hero/heroScreenModel.ts'), 'utf8');
    expect(model).toMatch(/paperDollSlotLabel/);
    expect(model).toMatch(/Casque/);
    expect(model).toMatch(/Talisman/);
  });
});