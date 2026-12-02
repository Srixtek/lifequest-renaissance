#!/usr/bin/env node
/**
 * V1-10E-R — captures PNG via export web Expo + Playwright.
 */
import { createHash } from 'node:crypto';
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
const CONFIG = path.join(OUT, 'visual-qa-config.json');

fs.mkdirSync(CAPTURES, { recursive: true });

const log = [];
function note(msg) {
  const line = { at: new Date().toISOString(), msg };
  log.push(line);
  console.log(msg);
}

function gitSha() {
  const r = spawnSync('git', ['rev-parse', 'HEAD'], { cwd: ROOT, encoding: 'utf8' });
  return r.status === 0 ? r.stdout.trim() : 'unknown';
}

function loadMatrix() {
  if (!fs.existsSync(CONFIG)) {
    spawnSync('npx', ['tsx', path.join(ROOT, 'scripts', 'export-visual-qa-config.ts')], {
      cwd: ROOT,
      stdio: 'inherit',
    });
  }
  const { matrix } = JSON.parse(fs.readFileSync(CONFIG, 'utf8'));
  if (!Array.isArray(matrix) || matrix.length < 30) {
    throw new Error(`visual-qa-config invalid: ${matrix?.length} entries`);
  }
  return matrix;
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
  note('=== V1-10E-R visual QA capture ===');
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

function pngHash(filePath) {
  const buf = fs.readFileSync(filePath);
  return createHash('sha256').update(buf).digest('hex').slice(0, 16);
}

async function captureWithPlaywright(matrix, sha) {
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
      if (spec.classId) qs.set('class', spec.classId);
      const url = `${base}/tools/visual-preview?${qs}`;
      const page = await browser.newPage();
      await page.goto(url, { waitUntil: 'load', timeout: 180_000 });
      await page.getByTestId('visual-qa-ready').waitFor({ state: 'visible', timeout: 180_000 });
      await page.waitForTimeout(800);

      for (const vp of spec.viewports) {
        await page.setViewportSize({ width: vp.width, height: vp.height });
        await page.waitForTimeout(300);
        const fileName = `${spec.id}-${vp.id}-${vp.width}x${vp.height}.png`;
        const file = path.join(CAPTURES, fileName);
        let scrollY = 0;
        let assertions = ['visual-qa-ready'];

        if (spec.renderType === 'scroll-section' && spec.scrollMarker) {
          try {
            const marker = page.locator(`[data-testid="${spec.scrollMarker}"]`);
            await marker.waitFor({ state: 'attached', timeout: 60_000 });
            await marker.scrollIntoViewIfNeeded({ timeout: 15_000 });
            await page.waitForTimeout(200);
            scrollY = await page.evaluate((id) => {
              const el = document.querySelector(`[data-testid="${id}"]`);
              return el ? Math.round(el.getBoundingClientRect().top + window.scrollY) : 0;
            }, spec.scrollMarker);
            assertions.push(spec.scrollMarker);
          } catch (scrollErr) {
            const mandatory =
              spec.mandatoryProduction ||
              (JSON.parse(fs.readFileSync(CONFIG, 'utf8')).mandatoryProductionScreens ?? []).includes(spec.screen);
            if (mandatory) {
              throw new Error(`scroll-marker obligatoire manquant ${spec.id} (${spec.scrollMarker}): ${scrollErr}`);
            }
            note(`scroll-marker warn ${spec.id}: ${scrollErr}`);
            assertions.push('scroll-marker-missing');
          }
          await page.screenshot({ path: file, fullPage: false });
        } else if (spec.renderType === 'viewport') {
          await page.screenshot({ path: file, fullPage: false });
        } else {
          await page.screenshot({ path: file, fullPage: true });
        }

        const hash = fs.existsSync(file) ? pngHash(file) : null;
        shots.push({
          captureId: spec.id,
          screen: spec.screen,
          viewport: vp.id,
          width: vp.width,
          height: vp.height,
          renderType: spec.renderType,
          captureKind: spec.captureKind,
          scrollMarker: spec.scrollMarker ?? null,
          scrollY,
          path: path.relative(ROOT, file),
          url,
          gitSha: sha,
          pngHash: hash,
          assertions,
        });
        note(`screenshot: ${file} (${spec.renderType})`);
      }
      await page.close();
    }
  } finally {
    await browser.close();
  }
  return shots;
}

function writeContactSheets() {
  spawnSync('python3', [path.join(ROOT, 'scripts', 'generate_visual_qa_contact_sheets.py')], {
    cwd: ROOT,
    stdio: 'inherit',
  });
  spawnSync('python3', [path.join(ROOT, 'scripts', 'generate_combat_assets_contact_sheet.py')], {
    cwd: ROOT,
    stdio: 'inherit',
  });
}

function mainFailure(code = 1) {
  fs.writeFileSync(
    META,
    JSON.stringify({ generatedAt: new Date().toISOString(), shots: [], log, failed: true }, null, 2),
  );
  process.exit(code);
}

try {
  const sha = gitSha();
  const matrix = loadMatrix();
  await runExport();
  const shots = await captureWithPlaywright(matrix, sha);
  writeContactSheets();
  const byRender = shots.reduce((acc, s) => {
    acc[s.renderType] = (acc[s.renderType] ?? 0) + 1;
    return acc;
  }, {});
  fs.writeFileSync(
    META,
    JSON.stringify(
      {
        generatedAt: new Date().toISOString(),
        gitSha: sha,
        solution: 'A-expo-web-playwright',
        expoWeb: 'ok',
        crossOriginIsolation: 'credentialless+same-origin',
        shotCount: shots.length,
        byRenderType: byRender,
        shots,
        log,
        harnessRoute: '/tools/visual-preview',
        config: path.relative(ROOT, CONFIG),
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