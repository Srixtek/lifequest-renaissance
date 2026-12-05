import * as fs from 'fs';
import * as path from 'path';

describe('V1-11C — design system & safe area', () => {
  test('TabScrollView — safe area centralisée', () => {
    const src = fs.readFileSync(path.join(__dirname, '../design-system/ui.tsx'), 'utf8');
    expect(src).toMatch(/useSafeAreaInsets/);
    expect(src).toMatch(/safeTop/);
    expect(src).toMatch(/paddingBottom: bottomPad/);
  });

  test('tabs layout — inset bas Android + clavier', () => {
    const src = fs.readFileSync(path.join(__dirname, '../../app/(tabs)/_layout.tsx'), 'utf8');
    expect(src).toMatch(/useSafeAreaInsets/);
    expect(src).toMatch(/tabBarHideOnKeyboard/);
  });

  test('root — SafeAreaProvider + StatusBar thémée', () => {
    const src = fs.readFileSync(path.join(__dirname, '../../app/_layout.tsx'), 'utf8');
    expect(src).toMatch(/SafeAreaProvider/);
    expect(src).toMatch(/StatusBar/);
    expect(src).toMatch(/useColors/);
  });

  test('touch targets — tokens exportés', () => {
    const theme = fs.readFileSync(path.join(__dirname, '../design-system/theme.ts'), 'utf8');
    const ui = fs.readFileSync(path.join(__dirname, '../design-system/ui.tsx'), 'utf8');
    expect(theme).toMatch(/touchTarget/);
    expect(ui).toMatch(/touchTarget/);
    expect(ui).toMatch(/minHeight: 48/);
  });

  test('inventaire — filtres 48dp scrollables', () => {
    const src = fs.readFileSync(path.join(__dirname, '../design-system/hero/HeroInventairePanel.tsx'), 'utf8');
    expect(src).toMatch(/minHeight: 48/);
    expect(src).toMatch(/ScrollView horizontal/);
  });

  test('héros — ressources distinctes (or / éclats / XP)', () => {
    const src = fs.readFileSync(path.join(__dirname, '../design-system/hero/HeroPersonnagePanel.tsx'), 'utf8');
    expect(src).toMatch(/ResourceBar/);
    expect(src).toMatch(/Éclats/);
    expect(src).toMatch(/XP/);
  });

  test('paper doll — espacement pieds', () => {
    const src = fs.readFileSync(path.join(__dirname, '../design-system/hero/HeroPaperDoll.tsx'), 'utf8');
    expect(src).toMatch(/feetRow/);
    expect(src).toMatch(/marginTop: spacing.sm/);
    expect(src).toMatch(/colors.card/);
  });
});