import * as fs from 'fs';
import * as path from 'path';
import { VISUAL_CAPTURE_MATRIX } from '../qa/visualCaptureManifest';

const ROOT = path.join(__dirname, '../..');

describe('V1-10E — infra visual QA', () => {
  test('manifest inclut scroll-section SC + classes C', () => {
    const ids = VISUAL_CAPTURE_MATRIX.map((e) => e.id);
    expect(ids).toContain('SC01');
    expect(ids).toContain('C04');
    expect(ids.filter((id) => id.startsWith('A')).length).toBe(12);
  });

  test('metro wasm + COOP middleware', () => {
    const metro = fs.readFileSync(path.join(ROOT, 'metro.config.js'), 'utf8');
    expect(metro).toMatch(/assetExts\.push\('wasm'/);
    expect(metro).toMatch(/Cross-Origin-Embedder-Policy/);
  });

  test('expo-router headers COOP/COEP', () => {
    const app = JSON.parse(fs.readFileSync(path.join(ROOT, 'app.json'), 'utf8'));
    const router = app.expo.plugins.find((p: unknown) => Array.isArray(p) && p[0] === 'expo-router');
    expect(router[1].headers['Cross-Origin-Opener-Policy']).toBe('same-origin');
  });

  test('scripts qa:visual présents', () => {
    expect(fs.existsSync(path.join(ROOT, 'scripts/visual-qa-capture.mjs'))).toBe(true);
    expect(fs.existsSync(path.join(ROOT, 'scripts/qa-visual-verify.mjs'))).toBe(true);
  });
});