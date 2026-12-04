#!/usr/bin/env node
/**
 * V1-10I-A — captures quotidiennes (360 + 320 dp) via harness Vite partagé.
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
const META = path.join(ROOT, 'qa', 'visual', 'capture-metadata.json');
const VITE_DIST = path.join(ROOT, 'dist-visual-vite');

const SCREENS = [
  { id: 'IA01', screen: 'home', label: 'Accueil' },
  { id: 'IA02', screen: 'habits', label: 'Habitudes' },
  { id: 'IA03', screen: 'missions', label: 'Missions' },
  { id: 'IA04', screen: 'daily-vape', label: 'Vape' },
  { id: 'IA05', screen: 'daily-alcool', label: 'Alcool' },
  { id: 'IA06', screen: 'daily-sport', label: 'Sport' },
  { id: 'IA07', screen: 'daily-proches', label: 'Proches' },
  { id: 'IA08', screen: 'daily-sans-ecran', label: 'Sans écran' },
  { id: 'IA09', screen: 'daily-porn', label: 'Pornographie' },
  { id: 'IA10', screen: 'daily-divers', label: 'Divers' },
  { id: 'IA11', screen: 'bilan', label: 'Bilan général' },
  { id: 'IA12', screen: 'bilan-sport', label: 'Bilan sport détaillé' },
  { id: 'IA13', screen: 'bilan-alcool', label: 'Bilan alcool détaillé' },
];

const VIEWPORTS = [
  { vpId: 'classic', width: 360, height: 800 },
  { vpId: 'narrow', width: 320, height: 640 },
];

const CAPTURE_MATRIX = SCREENS.flatMap((s) => VIEWPORTS.map((vp) => ({ ...s, ...vp })));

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
  fs.writeFileSync(path.join(ROOT, 'qa', 'visual', 'vite-ia-build.log'), `${r.stdout}\n${r.stderr}`);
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
      const url = `${base}/?${qs}`;
      const page = await browser.newPage();
      await page.goto(url, { waitUntil: 'load', timeout: 120_000 });
      await page.getByTestId('visual-qa-ready').waitFor({ state: 'attached', timeout: 120_000 });
      await page.setViewportSize({ width: spec.width, height: spec.height });
      await page.waitForTimeout(450);
      const vpId = spec.vpId;
      const fileName = `${spec.id}-${vpId}-${spec.width}x${spec.height}.png`;
      const file = path.join(CAPTURES, fileName);
      await page.screenshot({ path: file, fullPage: true });
      shots.push({
        captureId: spec.id,
        label: spec.label,
        screen: spec.screen,
        viewport: vpId,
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
        assertions: ['visual-qa-ready', 'vite-ia-harness'],
        captureStatus: 'current',
        verifiedAt: new Date().toISOString(),
        captureGitSha: sha,
        capturedAt: new Date().toISOString(),
        renderSourceFingerprint,
      });
      await page.close();
    }
  } finally {
    await browser.close();
    server.close();
  }

  const replaced = new Set(shots.map((s) => path.basename(s.path)));
  const prior = fs.existsSync(META) ? JSON.parse(fs.readFileSync(META, 'utf8')) : { shots: [] };
  const kept = (prior.shots ?? []).filter((s) => !replaced.has(path.basename(s.path ?? '')));
  const merged = [...kept, ...shots];
  const manifest = {
    ...prior,
    generatedAt: new Date().toISOString(),
    gitSha: sha,
    solution: 'IA-vite-playwright',
    viteHarness: 'visual-vite/main.tsx',
    renderSourceFingerprint,
    iaShotCount: shots.length,
    iaManifestRequired: true,
    shots: merged,
    provenance: {
      ...(prior.provenance ?? {}),
      ia_note:
        'Captures I-A01–13 quotidiennes (360/320) · manifest obligatoire · empreinte quotidienne étendue',
    },
  };
  fs.writeFileSync(META, JSON.stringify(manifest, null, 2));
  console.log(
    `visual-ia-capture: ${shots.length} PNG current · fingerprint ${renderSourceFingerprint} → ${CAPTURES}`,
  );
}

capture().catch((err) => {
  console.error(err);
  process.exit(1);
});