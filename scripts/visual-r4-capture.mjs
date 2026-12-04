#!/usr/bin/env node
/**
 * V1-10H-R4 — captures RPG : 10 H3 (360/393) + 320/393 pour écrans sensibles.
 */
import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { computeVisualRenderFingerprint } from './visual-render-fingerprint.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const CAPTURES = path.join(ROOT, 'qa', 'visual', 'captures');
const ART = path.join(ROOT, 'assets', 'art-direction');
const META = path.join(ROOT, 'qa', 'visual', 'capture-metadata.json');
const VITE_DIST = path.join(ROOT, 'dist-visual-vite');

const H3_MATRIX = [
  { id: 'H3-01', screen: 'kingdom', width: 360, height: 800, viewport: 'classic' },
  { id: 'H3-02', screen: 'character', width: 360, height: 800, viewport: 'classic' },
  { id: 'H3-03', screen: 'inventory', width: 360, height: 800, viewport: 'classic' },
  { id: 'H3-04', screen: 'forge', width: 360, height: 800, viewport: 'classic' },
  { id: 'H3-05', screen: 'skills', width: 360, height: 800, viewport: 'classic' },
  { id: 'H3-06', screen: 'combat', width: 360, height: 800, viewport: 'classic', victory: false },
  { id: 'H3-07', screen: 'combat-boss', width: 360, height: 800, viewport: 'classic' },
  { id: 'H3-08', screen: 'combat', width: 360, height: 800, viewport: 'classic', victory: true },
  { id: 'H3-09', screen: 'equipment-grid', width: 360, height: 800, viewport: 'classic' },
  { id: 'H3-10', screen: 'rpg-plates', width: 393, height: 852, viewport: 'classic' },
];

/** Héros, inventaire, forge, combat, compétences — 320 et 393 dp. */
const R4_RESPONSIVE = [
  { id: 'H3-02', screen: 'character', width: 320, height: 640, viewport: 'narrow' },
  { id: 'H3-02', screen: 'character', width: 393, height: 852, viewport: 'tall' },
  { id: 'H3-03', screen: 'inventory', width: 320, height: 640, viewport: 'narrow' },
  { id: 'H3-03', screen: 'inventory', width: 393, height: 852, viewport: 'tall' },
  { id: 'H3-04', screen: 'forge', width: 320, height: 640, viewport: 'narrow' },
  { id: 'H3-04', screen: 'forge', width: 393, height: 852, viewport: 'tall' },
  { id: 'H3-05', screen: 'skills', width: 320, height: 640, viewport: 'narrow' },
  { id: 'H3-05', screen: 'skills', width: 393, height: 852, viewport: 'tall' },
  { id: 'H3-06', screen: 'combat', width: 320, height: 640, viewport: 'narrow', victory: false },
  { id: 'H3-06', screen: 'combat', width: 393, height: 852, viewport: 'tall', victory: false },
];

const CAPTURE_MATRIX = [...H3_MATRIX, ...R4_RESPONSIVE];

function gitSha() {
  const r = spawnSync('git', ['rev-parse', 'HEAD'], { cwd: ROOT, encoding: 'utf8' });
  return r.status === 0 ? r.stdout.trim() : 'unknown';
}

function pngHash(filePath) {
  return createHash('sha256').update(fs.readFileSync(filePath)).digest('hex').slice(0, 16);
}

function buildVite() {
  const r = spawnSync('npx', ['vite', 'build', '--config', 'vite.visual.config.ts'], {
    cwd: ROOT,
    encoding: 'utf8',
    stdio: 'pipe',
    maxBuffer: 20 * 1024 * 1024,
  });
  fs.writeFileSync(path.join(ROOT, 'qa', 'visual', 'vite-r4-build.log'), `${r.stdout}\n${r.stderr}`);
  if (r.status !== 0) throw new Error(`vite build failed: ${r.stderr?.slice(-800)}`);
}

function startStatic(port) {
  const mime = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.png': 'image/png' };
  const server = http.createServer((req, res) => {
    let urlPath = req.url?.split('?')[0] ?? '/';
    let filePath = path.join(VITE_DIST, decodeURIComponent(urlPath));
    if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory() || !path.extname(urlPath)) {
      filePath = path.join(VITE_DIST, 'index.html');
    }
    res.setHeader('Content-Type', mime[path.extname(filePath)] ?? 'application/octet-stream');
    fs.createReadStream(filePath).pipe(res);
  });
  return new Promise((resolve, reject) => {
    server.listen(port, '127.0.0.1', () => resolve(server));
    server.on('error', reject);
  });
}

async function capture() {
  fs.mkdirSync(CAPTURES, { recursive: true });
  buildVite();
  if (!fs.existsSync(path.join(VITE_DIST, 'index.html'))) {
    throw new Error('dist-visual-vite/index.html manquant');
  }
  const { chromium } = await import('playwright');
  const port = 5199;
  const server = await startStatic(port);
  const base = `http://127.0.0.1:${port}`;
  const sha = gitSha();
  const renderSourceFingerprint = computeVisualRenderFingerprint();
  const browser = await chromium.launch({ headless: true, args: ['--no-sandbox'] });
  const shots = [];

  try {
    for (const spec of CAPTURE_MATRIX) {
      const qs = new URLSearchParams({ screen: spec.screen });
      if (spec.victory) qs.set('victory', '1');
      const url = `${base}/?${qs}`;
      const page = await browser.newPage();
      await page.goto(url, { waitUntil: 'networkidle', timeout: 120_000 });
      await page.getByTestId('visual-qa-ready').waitFor({ state: 'visible', timeout: 120_000 });
      await page.setViewportSize({ width: spec.width, height: spec.height });
      await page.waitForTimeout(450);
      const vp = spec.viewport ?? 'classic';
      const fileName = `${spec.id}-${vp}-${spec.width}x${spec.height}.png`;
      const file = path.join(CAPTURES, fileName);
      await page.screenshot({ path: file, fullPage: true });
      shots.push({
        captureId: spec.id,
        screen: spec.screen,
        viewport: vp,
        width: spec.width,
        height: spec.height,
        renderType: 'fullPage',
        captureKind: 'production-component',
        scrollMarker: null,
        scrollY: 0,
        path: path.relative(ROOT, file),
        url,
        gitSha: sha,
        pngHash: pngHash(file),
        assertions: ['visual-qa-ready', 'vite-r4-harness'],
        captureStatus: 'current',
        verifiedAt: new Date().toISOString(),
        captureGitSha: sha,
        capturedAt: new Date().toISOString(),
        renderSourceFingerprint,
      });
      await page.close();
    }
    const platesShot = shots.find((s) => s.captureId === 'H3-10');
    if (platesShot && fs.existsSync(path.join(ROOT, platesShot.path))) {
      fs.copyFileSync(path.join(ROOT, platesShot.path), path.join(ART, 'v1-10h-r4-compositions.png'));
    }
  } finally {
    await browser.close();
    server.close();
  }

  const replaced = new Set(shots.map((s) => path.basename(s.path)));
  const prior = fs.existsSync(META) ? JSON.parse(fs.readFileSync(META, 'utf8')) : { shots: [] };
  const kept = (prior.shots ?? []).filter((s) => !replaced.has(path.basename(s.path ?? '')));
  const merged = [...kept, ...shots];
  fs.writeFileSync(
    META,
    JSON.stringify(
      {
        ...prior,
        generatedAt: new Date().toISOString(),
        gitSha: sha,
        solution: 'R4-vite-playwright',
        viteHarness: 'visual-vite/main.tsx',
        renderSourceFingerprint,
        r4ShotCount: shots.length,
        shots: merged,
        provenance: {
          ...(prior.provenance ?? {}),
          r4_note: 'Captures H3 + 320/393 via Vite · empreinte sources dans renderSourceFingerprint',
        },
      },
      null,
      2,
    ),
  );
  console.log(
    `visual-r4-capture: ${shots.length} PNG current · fingerprint ${renderSourceFingerprint} → ${CAPTURES}`,
  );
}

capture().catch((err) => {
  console.error(err);
  process.exit(1);
});