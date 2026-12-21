#!/usr/bin/env node
/**
 * LQ-170 — sync captures smoke Android → store pilotes + comparatif prototype vs Android réel.
 *
 * Usage:
 *   node scripts/sync-les-hautes-terres-pilots-android.mjs <artifactDir> [commitShort] [runId]
 */
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const STORE =
  process.env.HT_PILOTS_STORE ||
  '/cursor/stores/bc-a1167d28-b363-45dd-81da-abe99d485f64/media/les-hautes-terres-pilots';
const PROTOTYPE_HTML =
  '/cursor/stores/bc-a1167d28-b363-45dd-81da-abe99d485f64/media/prototype-les-hautes-terres/LifeQuest-Nocturne.html';

const artifactDir = path.resolve(process.argv[2] || 'android-internal-artifacts');
const commit = process.argv[3] || 'unknown';
const runId = process.argv[4] || '';

const MAP = [
  ['pilot-nocturne-accueil.png', 'accueil', 0],
  ['pilot-nocturne-habitudes.png', 'habitudes', 1],
  ['pilot-nocturne-bilan.png', 'bilan', 4],
];

function pngSize(file) {
  const buf = fs.readFileSync(file);
  if (buf.length < 24 || buf.toString('ascii', 0, 8) !== '\x89PNG\r\n\x1a\n') return null;
  return { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20) };
}

async function ensurePrototype( androidW, androidH) {
  if (!fs.existsSync(PROTOTYPE_HTML)) return;
  let chromium;
  try {
    ({ chromium } = await import('playwright'));
  } catch {
    return;
  }
  const browser = await chromium.launch({ headless: true, args: ['--no-sandbox'] });
  const page = await browser.newPage({ viewport: { width: androidW, height: androidH } });
  await page.goto(`file://${PROTOTYPE_HTML}`, { waitUntil: 'networkidle' });
  await page.waitForTimeout(400);
  for (const [, base, protoIdx] of MAP) {
    await page.evaluate((i) => {
      // @ts-expect-error demo
      go(i);
    }, protoIdx);
    await page.waitForTimeout(350);
    const name = `prototype-${base}-android-match.png`;
    await page.locator('#app').screenshot({ path: path.join(STORE, name) });
    fs.copyFileSync(path.join(STORE, name), path.join(STORE, `prototype-${base}.png`));
  }
  await browser.close();
}

function writeComparatif(deviceNote) {
  const rows = MAP.map(([, base]) => `
<section id="${base}">
  <h2>${base}</h2>
  <div class="pair">
    <figure><figcaption>Prototype · Nocturne HTML (${deviceNote.protoViewport})</figcaption>
      <img src="prototype-${base}.png" alt="prototype ${base}"/></figure>
    <figure><figcaption>Android émulateur · Fixture90j · ${commit}${runId ? ` · run ${runId}` : ''}</figcaption>
      <img src="${base}.png" alt="android ${base}"/></figure>
  </div>
</section>`).join('\n');

  const harnessNote = fs.existsSync(path.join(STORE, 'accueil-390x844.png'))
    ? `<p class="meta">Référence structurelle complémentaire : captures harness web (320/390/430) dans ce dossier (<code>*-320x640.png</code>…).</p>`
    : '';

  const html = `<!DOCTYPE html>
<html lang="fr"><head><meta charset="utf-8"/><meta name="viewport" content="width=device-width,initial-scale=1"/>
<title>Les Hautes Terres — comparatif LQ-170 · ${commit}</title>
<style>
  *{box-sizing:border-box}body{margin:0;background:#060e12;color:#e8f0ef;font:14px system-ui;padding:24px;max-width:1200px}
  h1{font:600 22px Georgia;color:#f6d395}h2{margin:28px 0 12px;font-size:17px}
  .pair{display:grid;grid-template-columns:1fr 1fr;gap:16px}@media(max-width:800px){.pair{grid-template-columns:1fr}}
  figure{margin:0}figcaption{font-size:12px;color:#a4b9b8;margin-bottom:8px;line-height:1.45}
  img{width:100%;max-width:420px;border-radius:16px;border:1px solid #ffffff14;box-shadow:0 12px 40px #0006}
  .meta{color:#8aa;font-size:12px;line-height:1.6;margin:16px 0}
  .device{background:#0e2026;border:1px solid #ffffff18;border-radius:10px;padding:12px 14px;margin-bottom:20px}
</style></head><body>
<h1>Les Hautes Terres — validation owner (LQ-170)</h1>
<div class="device"><strong>Device smoke CI</strong> — ${deviceNote.label}<br/>
Résolution capture PNG : <code>${deviceNote.width}×${deviceNote.height}</code> px<br/>
Prototype recadré au même viewport pour comparaison juste.</div>
<p class="meta">Branche <code>cursor/redemption-checkpoint-2-0843</code> · commit <code>${commit}</code> · données <code>Fixture90j</code> (<code>qa/fixtures/lifestyle-redemption-gate.lqbackup</code>).</p>
${rows}
${harnessNote}
<p class="meta">Android : <code>scripts/android-internal-smoke.sh</code> → <code>pilot-nocturne-*.png</code>. Prototype : <code>LifeQuest-Nocturne.html</code>.</p>
</body></html>`;
  fs.writeFileSync(path.join(STORE, 'comparatif.html'), html);
}

async function main() {
  fs.mkdirSync(STORE, { recursive: true });
  let copied = 0;
  let size = null;
  for (const [srcName, base] of MAP) {
    const src = path.join(artifactDir, srcName);
    if (!fs.existsSync(src)) {
      const alt = path.join(artifactDir, srcName.replace('pilot-nocturne-', '').replace('accueil', '02-camp').replace('habitudes', '05-seven-habits'));
      if (fs.existsSync(alt)) {
        fs.copyFileSync(alt, path.join(STORE, `${base}.png`));
        copied++;
        size = size || pngSize(path.join(STORE, `${base}.png`));
        continue;
      }
      console.warn('missing', srcName);
      continue;
    }
    fs.copyFileSync(src, path.join(STORE, `${base}.png`));
    fs.copyFileSync(src, path.join(STORE, `android-${base}.png`));
    copied++;
    size = size || pngSize(path.join(STORE, `${base}.png`));
    console.log('copied', base);
  }
  if (copied < 3) {
    process.exitCode = 1;
    console.error('Need 3/3 pilot PNGs');
    return;
  }
  const w = size?.width ?? 1080;
  const h = size?.height ?? 2400;
  await ensurePrototype(w, h);
  writeComparatif({
    label: 'GitHub Actions · ReactiveCircus android-emulator-runner · API 30 · google_apis · x86_64',
    width: w,
    height: h,
    protoViewport: `${w}×${h}`,
  });
  console.log('comparatif →', path.join(STORE, 'comparatif.html'));
}

await main();