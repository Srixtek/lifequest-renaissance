#!/usr/bin/env node
/**
 * V1-09G — captures Playwright via montages Jest (composants réels, sans SQLite).
 * Expo export --platform web échoue : wa-sqlite.wasm (voir qa/visual/expo-web-export.log).
 */
import { execSync, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
const ROOT = path.resolve(path.dirname(process.argv[1] ?? '.'), '..');
const OUT = path.join(ROOT, 'qa', 'visual');
const META = path.join(OUT, 'capture-metadata.json');

fs.mkdirSync(OUT, { recursive: true });

const log = [];
function note(msg) {
  log.push({ at: new Date().toISOString(), msg });
  console.log(msg);
}

note('=== V1-09G visual QA capture ===');

try {
  const web = spawnSync('npx', ['expo', 'export', '--platform', 'web'], {
    cwd: ROOT,
    encoding: 'utf8',
    maxBuffer: 20 * 1024 * 1024,
  });
  fs.writeFileSync(path.join(OUT, 'expo-web-export.log'), `${web.stdout}\n${web.stderr}`);
  note(web.status === 0 ? 'expo web export: OK' : 'expo web export: FAILED (wa-sqlite.wasm) — voir expo-web-export.log');
} catch (e) {
  note(`expo web export error: ${e}`);
}

try {
  execSync('npm test -- --runInBand src/tests/v1-09gVisualQaCapture.test.tsx', {
    cwd: ROOT,
    stdio: 'inherit',
    env: { ...process.env, VISUAL_QA_OUT: OUT },
  });
  note('jest visual mount matrix: OK');
} catch {
  note('jest visual mount matrix: FAILED');
}

const viewports = [
  { id: 'narrow', width: 320, height: 640 },
  { id: 'classic', width: 360, height: 800 },
  { id: 'tall', width: 393, height: 852 },
  { id: 'wide', width: 412, height: 915 },
];

let playwright = null;
try {
  const { chromium } = await import('playwright');
  playwright = chromium;
} catch (e) {
  note(`playwright import failed: ${e}`);
}

const shots = [];
if (playwright) {
  const browser = await playwright.launch({ headless: true, args: ['--no-sandbox'] });
  const matrixPath = path.join(OUT, 'mount-matrix.html');
  if (fs.existsSync(matrixPath)) {
    const page = await browser.newPage();
    for (const vp of viewports) {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      await page.goto(`file://${matrixPath}`, { waitUntil: 'networkidle' });
      const outFile = path.join(OUT, `harness-${vp.id}-${vp.width}x${vp.height}.png`);
      await page.screenshot({ path: outFile, fullPage: true });
      shots.push({ viewport: vp.id, path: outFile, width: vp.width, height: vp.height });
      note(`screenshot: ${outFile}`);
    }
    await page.close();
  } else {
    note('mount-matrix.html absent — pas de capture PNG');
  }
  await browser.close();
}

fs.writeFileSync(
  META,
  JSON.stringify(
    {
      generatedAt: new Date().toISOString(),
      expoWeb: 'failed-wa-sqlite-wasm',
      viewports,
      shots,
      log,
      harnessRoute: '/tools/visual-preview',
      isolatedSqlite: true,
    },
    null,
    2,
  ),
);
note(`metadata: ${META}`);