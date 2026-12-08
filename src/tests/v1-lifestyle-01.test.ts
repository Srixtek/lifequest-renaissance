import fs from 'fs';
import path from 'path';
const ROOT = path.join(__dirname, '../..');

describe('LIFESTYLE 01 — produit hors RPG', () => {
  test('flag produit actif en build (EXPO_PUBLIC_LIFESTYLE_PRODUCT≠0)', () => {
    const prev = process.env.EXPO_PUBLIC_LIFESTYLE_PRODUCT;
    process.env.EXPO_PUBLIC_LIFESTYLE_PRODUCT = '1';
    jest.resetModules();
    const { LIFESTYLE_PRODUCT } = require('../config/lifestyleProduct');
    const { lifestyleSuppressesNewWalletCredits } = require('../domain/economy/walletCreditPolicy');
    expect(LIFESTYLE_PRODUCT).toBe(true);
    expect(lifestyleSuppressesNewWalletCredits()).toBe(true);
    process.env.EXPO_PUBLIC_LIFESTYLE_PRODUCT = prev ?? '0';
    jest.resetModules();
  });

  test('navigation 5 onglets', () => {
    const layout = fs.readFileSync(path.join(ROOT, 'app/(tabs)/_layout.tsx'), 'utf8');
    expect(layout).toMatch(/name="habits"/);
    expect(layout).toMatch(/title: 'Habitudes'/);
    expect(layout).toMatch(/name="objectives"/);
    expect(layout).toMatch(/title: 'Objectifs'/);
    expect(layout).toMatch(/name="journal"/);
    expect(layout).toMatch(/href: null.*adventure/s);
    expect(layout).toMatch(/href: null.*character/s);
  });

  test('en-tête sans portefeuille or/éclats', () => {
    const bar = fs.readFileSync(path.join(ROOT, 'src/design-system/ux/TabWalletTitleBar.tsx'), 'utf8');
    expect(bar).toMatch(/TabLifestyleTitleBar/);
    expect(bar).toMatch(/LIFESTYLE_PRODUCT/);
    const overlay = fs.readFileSync(path.join(ROOT, 'src/design-system/GlobalRewardOverlay.tsx'), 'utf8');
    expect(overlay).toMatch(/LIFESTYLE_PRODUCT/);
    expect(overlay).toMatch(/return null/);
  });

  test('royaume redirigé', () => {
    const kingdom = fs.readFileSync(path.join(ROOT, 'app/kingdom/_layout.tsx'), 'utf8');
    expect(kingdom).toMatch(/Redirect/);
    const adv = fs.readFileSync(path.join(ROOT, 'app/(tabs)/adventure.tsx'), 'utf8');
    expect(adv).toMatch(/Redirect/);
  });

  test('économie lifestyle bloque crédits wallet', () => {
    const svc = fs.readFileSync(path.join(ROOT, 'src/domain/services/realActionRewardService.ts'), 'utf8');
    expect(svc).toMatch(/creditGoldFromLifestyleActivity/);
    expect(svc).toMatch(/LIFESTYLE_PRODUCT/);
  });
});