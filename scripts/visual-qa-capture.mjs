#!/usr/bin/env node
/**
 * V1-10E — captures PNG réelles via export web Expo + Playwright.
 * Solution A : metro wasm + COOP/COEP (metro.config.js, app.json expo-router headers).
 */
import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(ROOT, 'qa', 'visual');
const CAPTURES = path.join(OUT, 'captures');
const DIST = path.join(ROOT, 'dist');
const META = path.join(OUT, 'capture-metadata.json');
const MANIFEST = path.join(ROOT, 'src', 'qa', 'visualCaptureManifest.ts');

fs.mkdirSync(CAPTURES, { recursive: true });

const log = [];
function note(msg) {
  const line = { at: new Date().toISOString(), msg };
  log.push(line);
  console.log(msg);
}

function parseCaptureMatrix() {
  const src = fs.readFileSync(MANIFEST, 'utf8');
  const entries = [];
  const blockRe = /\{\s*id:\s*'([^']+)'[^}]*screen:\s*'([^']+)'([^}]*)\}/g;
  let m;
  while ((m = blockRe.exec(src))) {
    const id = m[1];
    const screen = m[2];
    const tail = m[3];
    const combatVictory = /combatVictory:\s*true/.test(tail);
    const showOverlay = /showOverlay:\s*true/.test(tail);
    let viewports = [];
    if (/viewports:\s*WIDE_VP/.test(tail)) {
      viewports = [
        { id: 'narrow', width: 320, height: 640 },
        { id: 'classic', width: 360, height: 800 },
        { id: 'tall', width: 393, height: 852 },
        { id: 'wide', width: 412, height: 915 },
      ];
    } else {
      viewports = [
        { id: 'classic', width: 360, height: 800 },
        { id: 'tall', width: 393, height: 852 },
      ];
    }
    entries.push({ id, screen, combatVictory, showOverlay, viewports });
  }
  if (entries.length < 23) {
    throw new Error(`Manifest parse incomplete: ${entries.length} entries`);
  }
  return entries;
}

function startStaticServer(port) {
  const coop = {
    'Cross-Origin-Embedder-Policy': 'credentialless',
    'Cross-Origin-Opener-Policy': 'same-origin',
  };
  const mime = {
    '.html': 'text/html',
    '.js': 'application/javascript',
    '.wasm': 'application/wasm',
    '.json': 'application/json',
    '.png': 'image/png',
    '.ico': 'image/x-icon',
  };
  const server = http.createServer((req, res) => {
    for (const [k, v] of Object.entries(coop)) res.setHeader(k, v);
    const urlPath = req.url?.split('?')[0] ?? '/';
    let filePath = path.join(DIST, decodeURIComponent(urlPath));
    if (!filePath.startsWith(DIST)) {
      res.writeHead(403);
      res.end();
      return;
    }
    try {
      if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory() || !path.extname(urlPath)) {
        filePath = path.join(DIST, 'index.html');
      }
    } catch {
      filePath = path.join(DIST, 'index.html');
    }
    const ext = path.extname(filePath);
    res.setHeader('Content-Type', mime[ext] ?? 'application/octet-stream');
    fs.createReadStream(filePath).pipe(res);
  });
  return new Promise((resolve, reject) => {
    server.listen(port, '127.0.0.1', () => resolve({ server, port }));
    server.on('error', reject);
  });
}

async function runExport() {
  note('=== V1-10E visual QA capture ===');
  const web = spawnSync('npx', ['expo', 'export', '--platform', 'web'], {
    cwd: ROOT,
    encoding: 'utf8',
    env: { ...process.env, EXPO_PUBLIC_VISUAL_QA: '1' },
    maxBuffer: 30 * 1024 * 1024,
  });
  fs.writeFileSync(path.join(OUT, 'expo-web-export.log'), `${web.stdout}\n${web.stderr}`);
  if (web.status !== 0) {
    note('expo web export: FAILED');
    throw new Error('expo web export failed');
  }
  note('expo web export: OK');
}

async function captureWithPlaywright(matrix) {
  let chromium;
  try {
    ({ chromium } = await import('playwright'));
  } catch (e) {
    note(`playwright import failed: ${e}`);
    throw e;
  }

  const { port } = await startStaticServer(4173);
  const base = `http://127.0.0.1:${port}`;
  const browser = await chromium.launch({ headless: true, args: ['--no-sandbox'] });
  const shots = [];

  try {
    for (const spec of matrix) {
      const qs = new URLSearchParams({
        screen: spec.screen,
        demo: '0',
        victory: spec.combatVictory ? '1' : '0',
        overlay: spec.showOverlay ? '1' : '0',
      });
      const url = `${base}/tools/visual-preview?${qs}`;
      const page = await browser.newPage();
      await page.goto(url, { waitUntil: 'load', timeout: 120_000 });
      await page.getByText(/QA visuelle V1-10E/i).waitFor({ state: 'visible', timeout: 90_000 });
      for (const vp of spec.viewports) {
        await page.setViewportSize({ width: vp.width, height: vp.height });
        await page.waitForTimeout(400);
        const file = path.join(CAPTURES, `${spec.id}-${vp.id}-${vp.width}x${vp.height}.png`);
        await page.screenshot({ path: file, fullPage: true });
        shots.push({
          captureId: spec.id,
          screen: spec.screen,
          viewport: vp.id,
          width: vp.width,
          height: vp.height,
          path: path.relative(ROOT, file),
          url,
        });
        note(`screenshot: ${file}`);
      }
      await page.close();
    }
  } finally {
    await browser.close();
  }
  return shots;
}

function writeContactSheets() {
  try {
    spawnSync('python3', [path.join(ROOT, 'scripts', 'generate_visual_qa_contact_sheets.py')], {
      cwd: ROOT,
      stdio: 'inherit',
    });
    note('contact sheets: OK');
  } catch {
    note('contact sheets: skipped (python/Pillow)');
  }
}

function mainFailure(code = 1) {
  fs.writeFileSync(
    META,
    JSON.stringify({ generatedAt: new Date().toISOString(), shots: [], log, failed: true }, null, 2),
  );
  process.exit(code);
}

try {
  const matrix = parseCaptureMatrix();
  await runExport();
  const shots = await captureWithPlaywright(matrix);
  writeContactSheets();
  fs.writeFileSync(
    META,
    JSON.stringify(
      {
        generatedAt: new Date().toISOString(),
        solution: 'A-expo-web-playwright',
        expoWeb: 'ok',
        crossOriginIsolation: 'credentialless+same-origin',
        shotCount: shots.length,
        shots,
        log,
        harnessRoute: '/tools/visual-preview',
      },
      null,
      2,
    ),
  );
  note(`metadata: ${META} (${shots.length} PNG)`);
  if (shots.length === 0) mainFailure(1);
} catch (err) {
  note(`fatal: ${err}`);
  mainFailure(1);
}