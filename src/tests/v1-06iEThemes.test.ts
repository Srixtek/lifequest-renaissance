import * as fs from 'fs';
import * as path from 'path';
import { getDb } from '../data/db/client';
import { setUiThemeId, getUiThemeId } from '../data/db/repositories/settingsRepo';
import { THEME_CATALOG, THEME_PALETTES, getThemeColors } from '../design-system/themePalettes';
import { useThemeStore } from '../state/themeStore';
import { nodeSqliteAvailable, openNodeSqliteDb, type TestDb } from './helpers/nodeSqliteDb';

const suite = nodeSqliteAvailable() ? describe : describe.skip;

suite('V1-06I-E — thèmes dynamiques & polish', () => {
  let t: TestDb;

  beforeEach(async () => {
    t = await openNodeSqliteDb();
    useThemeStore.setState({
      themeId: 'emeraude',
      colors: THEME_PALETTES.emeraude,
      hydrated: false,
    });
  });
  afterEach(() => t.close());

  test('1. six palettes cataloguées', () => {
    expect(Object.keys(THEME_CATALOG)).toHaveLength(6);
    expect(THEME_CATALOG.emeraude.label).toBe('Émeraude');
    expect(THEME_CATALOG.saphir.label).toBe('Saphir');
  });

  test('2. persistance ui_theme (settings)', async () => {
    await setUiThemeId(t.db, 'rubis');
    expect(await getUiThemeId(t.db)).toBe('rubis');
    await setUiThemeId(t.db, 'nope');
    expect(await getUiThemeId(t.db)).toBe('nope');
  });

  test('3. identifiant thème invalide rejeté', () => {
    const { isThemeId } = require('../design-system/themePalettes');
    expect(isThemeId('rubis')).toBe(true);
    expect(isThemeId('bogus')).toBe(false);
  });

  test('4. useThemedStyles / ThemeProvider présents', () => {
    const theme = fs.readFileSync(path.join(__dirname, '../design-system/theme.ts'), 'utf8');
    expect(theme).toMatch(/useThemedStyles/);
    const prov = fs.readFileSync(path.join(__dirname, '../design-system/ThemeProvider.tsx'), 'utf8');
    expect(prov).toMatch(/ThemeProvider/);
  });

  test('5. section Apparence dans paramètres', () => {
    const settings = fs.readFileSync(path.join(__dirname, '../../app/settings/index.tsx'), 'utf8');
    const appearance = fs.readFileSync(path.join(__dirname, '../../app/settings/appearance.tsx'), 'utf8');
    expect(settings).toMatch(/settings\/appearance/);
    expect(appearance).toMatch(/ThemeAppearanceSection/);
    const sec = fs.readFileSync(path.join(__dirname, '../design-system/ThemeAppearanceSection.tsx'), 'utf8');
    expect(sec).toMatch(/emeraude/);
    expect(sec).toMatch(/obsidienne/);
  });

  test('6. Proches : MonthlyCalendar, pas buildMonthGrid', () => {
    const proches = fs.readFileSync(path.join(__dirname, '../design-system/ProchesTracker.tsx'), 'utf8');
    expect(proches).toMatch(/<MonthlyCalendar/);
    expect(proches).not.toMatch(/buildMonthGrid/);
  });

  test('7. record pompes = pushups only', () => {
    const adv = fs.readFileSync(path.join(__dirname, '../domain/services/bilanAdvancedService.ts'), 'utf8');
    expect(adv).toMatch(/activity_id = 'pushups'/);
  });

  test('8. mig 023 FK ON en finally', () => {
    const client = fs.readFileSync(path.join(__dirname, '../data/db/client.ts'), 'utf8');
    expect(client).toMatch(/finally/);
    expect(client).toMatch(/foreign_keys = ON/);
  });

  test('9. setTheme met à jour la palette en mémoire', async () => {
    await useThemeStore.getState().setTheme('saphir');
    expect(useThemeStore.getState().colors.bg).toBe(getThemeColors('saphir').bg);
  });

  test('10. backup inclut settings', () => {
    const backup = fs.readFileSync(path.join(__dirname, '../domain/services/backupService.ts'), 'utf8');
    expect(backup).toMatch(/'settings'/);
  });
});