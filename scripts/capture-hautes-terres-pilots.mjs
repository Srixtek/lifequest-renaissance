#!/usr/bin/env node
/**
 * Captures locales pilotes Les Hautes Terres — 3 viewports × 3 écrans (web harness).
 */
import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const STORE =
  process.env.HT_PILOTS_STORE ||
  '/cursor/stores/bc-a1167d28-b363-45dd-81da-abe99d485f64/media/les-hautes-terres-pilots';
const PROTOTYPE_HTML =
  '/cursor/stores/bc-a1167d28-b363-45dd-81da-abe99d485f64/media/prototype-les-hautes-terres/LifeQuest-Nocturne.html';
const DIST = path.join(ROOT, 'dist');

const VIEWPORTS = [
  { id: '320x640', width: 320, height: 640 },
  { id: '390x844', width: 390, height: 844 },
  { id: '430x932', width: 430, height: 932 },
];

const PANELS = [
  { panel: 'accueil', base: 'accueil', protoIdx: 0 },
  { panel: 'habitudes', base: 'habitudes', protoIdx: 1 },
  { panel: 'bilan', base: 'bilan', protoIdx: 4 },
];

function gitSha() {
  const r = spawnSync('git', ['rev-parse', '--short', 'HEAD'], { cwd: ROOT, encoding: 'utf8' });
  return r.status === 0 ? r.stdout.trim() : 'unknown';
}

const COMMIT = gitSha();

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
    res.setHeader('Content-Type', mime[path.extname(filePath)] ?? 'application/octet-stream');
    fs.createReadStream(filePath).pipe(res);
  });
  return new Promise((resolve, reject) => {
    server.listen(port, '127.0.0.1', () => resolve({ server, port }));
    server.on('error', reject);
  });
}

async function runExport() {
  console.log('expo export web…');
  const web = spawnSync('npx', ['expo', 'export', '--platform', 'web'], {
    cwd: ROOT,
    encoding: 'utf8',
    env: {
      ...process.env,
      EXPO_PUBLIC_LIFESTYLE_PRODUCT: '1',
      EXPO_PUBLIC_HAUTES_TERRES_CAPTURE: '1',
    },
    maxBuffer: 40 * 1024 * 1024,
  });
  if (web.status !== 0) {
    console.error(web.stdout);
    console.error(web.stderr);
    throw new Error('expo web export failed');
  }
}

async function capturePrototype(chromium, store) {
  if (!fs.existsSync(PROTOTYPE_HTML)) {
    console.warn('prototype HTML missing, skip');
    return;
  }
  const browser = await chromium.launch({ headless: true, args: ['--no-sandbox'] });
  try {
    for (const vp of VIEWPORTS) {
      const page = await browser.newPage({ viewport: { width: vp.width, height: vp.height } });
      await page.goto(`file://${PROTOTYPE_HTML}`, { waitUntil: 'networkidle' });
      await page.waitForTimeout(400);
      for (const { base, protoIdx } of PANELS) {
        await page.evaluate((i) => {
          // @ts-expect-error demo
          go(i);
        }, protoIdx);
        await page.waitForTimeout(350);
        const name = `prototype-${base}-${vp.id}.png`;
        await page.locator('#app').screenshot({ path: path.join(store, name) });
        if (vp.id === '390x844') {
          await page.locator('#app').screenshot({ path: path.join(store, `prototype-${base}.png`) });
        }
        console.log('proto', name);
      }
      await page.close();
    }
  } finally {
    await browser.close();
  }
}

async function captureRn(chromium, store) {
  const { port, server } = await startStaticServer(4177);
  const baseUrl = `http://127.0.0.1:${port}`;
  const browser = await chromium.launch({ headless: true, args: ['--no-sandbox'] });
  try {
    for (const vp of VIEWPORTS) {
      const page = await browser.newPage();
      await page.setViewportSize({ width: vp.width, height: vp.height });
      for (const { panel, base } of PANELS) {
        const url = `${baseUrl}/tools/hautes-terres-capture?panel=${panel}`;
        await page.goto(url, { waitUntil: 'load', timeout: 180_000 });
        await page.getByTestId('hautes-terres-capture-ready').waitFor({ state: 'visible', timeout: 120_000 });
        await page.waitForTimeout(600);
        const file = path.join(store, `${base}-${vp.id}.png`);
        await page.screenshot({ path: file, fullPage: false });
        if (vp.id === '390x844') {
          fs.copyFileSync(file, path.join(store, `${base}.png`));
        }
        console.log('rn', path.basename(file));
      }
      await page.close();
    }
  } finally {
    await browser.close();
    server.close();
  }
}

function writeComparatif(store) {
  const vpRows = VIEWPORTS.map(
    (vp) => `
<h2>Viewport ${vp.width}×${vp.height}</h2>
${PANELS.map(
  (p) => `
<section id="${p.base}-${vp.id}">
  <h3>${p.base}</h3>
  <div class="pair">
    <figure><figcaption>Prototype</figcaption><img src="prototype-${p.base}-${vp.id}.png" alt="proto ${p.base}"/></figure>
    <figure><figcaption>RN harness · ${COMMIT}</figcaption><img src="${p.base}-${vp.id}.png" alt="rn ${p.base}"/></figure>
  </div>
</section>`,
).join('')}
`,
  ).join('\n');

  const html = `<!DOCTYPE html>
<html lang="fr"><head><meta charset="utf-8"/><meta name="viewport" content="width=device-width,initial-scale=1"/>
<title>Les Hautes Terres — comparatif · ${COMMIT}</title>
<style>
  *{box-sizing:border-box}body{margin:0;background:#060e12;color:#e8f0ef;font:14px system-ui;padding:24px;max-width:1280px}
  h1{font:600 22px Georgia;color:#f6d395}h2{margin:32px 0 12px;font-size:18px;color:#c9dde8}h3{margin:16px 0 8px;font-size:15px}
  .pair{display:grid;grid-template-columns:1fr 1fr;gap:16px}@media(max-width:800px){.pair{grid-template-columns:1fr}}
  figure{margin:0}figcaption{font-size:12px;color:#a4b9b8;margin-bottom:8px}
  img{width:100%;max-width:${430}px;border-radius:16px;border:1px solid #ffffff14}
  .meta{color:#8aa;font-size:12px;line-height:1.6;margin-top:24px}
</style></head><body>
<h1>Les Hautes Terres — retouches visuelles</h1>
<p class="meta">Commit <code>${COMMIT}</code> · captures web <code>/tools/hautes-terres-capture</code> (fixture statique DA + composants prod) · 3 viewports.</p>
${vpRows}
<p class="meta">Vérifier visuellement : pas de texte tronqué, titres redondants masqués sur Accueil, KPI/sparklines Habitudes, synth Bilan above-the-fold.</p>
</body></html>`;
  fs.writeFileSync(path.join(store, 'comparatif.html'), html);
}

async function main() {
  fs.mkdirSync(STORE, { recursive: true });
  await runExport();
  const { chromium } = await import('playwright');
  await capturePrototype(chromium, STORE);
  await captureRn(chromium, STORE);
  writeComparatif(STORE);
  console.log('done →', STORE);
}

await main();