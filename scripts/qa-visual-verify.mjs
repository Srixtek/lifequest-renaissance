#!/usr/bin/env node
/** V1-10F — captures requises + PNG valides + métadonnées + assertions production. */
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const CAPTURES = path.join(ROOT, 'qa', 'visual', 'captures');
const CONFIG = path.join(ROOT, 'qa', 'visual', 'visual-qa-config.json');
const META = path.join(ROOT, 'qa', 'visual', 'capture-metadata.json');

const PNG_SIG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

function readPngSize(filePath) {
  const buf = fs.readFileSync(filePath);
  if (buf.length < 24 || !buf.subarray(0, 8).equals(PNG_SIG)) return null;
  const width = buf.readUInt32BE(16);
  const height = buf.readUInt32BE(20);
  return { width, height };
}

function pngHash(filePath) {
  return createHash('sha256').update(fs.readFileSync(filePath)).digest('hex').slice(0, 16);
}

function parseViewportFromName(fileName) {
  const m = fileName.match(/-(\d+)x(\d+)\.png$/);
  if (!m) return null;
  return { width: Number(m[1]), height: Number(m[2]) };
}

if (!fs.existsSync(CONFIG)) {
  console.error('qa:visual — visual-qa-config.json manquant (npm run qa:visual:config)');
  process.exit(1);
}

const { matrix, mandatoryProductionScreens } = JSON.parse(fs.readFileSync(CONFIG, 'utf8'));
const expected = [];
for (const spec of matrix) {
  for (const vp of spec.viewports) {
    expected.push(`${spec.id}-${vp.id}-${vp.width}x${vp.height}.png`);
  }
}

const missing = expected.filter((f) => !fs.existsSync(path.join(CAPTURES, f)));
if (missing.length) {
  console.error(`qa:visual — ${missing.length} capture(s) manquante(s):`);
  for (const f of missing.slice(0, 24)) console.error(`  ${f}`);
  process.exit(1);
}

const meta = fs.existsSync(META) ? JSON.parse(fs.readFileSync(META, 'utf8')) : null;
if (!meta?.gitSha || !meta?.shotCount) {
  console.error('qa:visual — capture-metadata.json incomplet (relancer qa:visual:capture)');
  process.exit(1);
}

const mandatory = matrix.filter(
  (s) => s.mandatoryProduction || mandatoryProductionScreens?.includes(s.screen),
);
const placeholderViolations = mandatory.filter((s) => s.captureKind === 'placeholder');
if (placeholderViolations.length) {
  console.error('qa:visual — captures obligatoires encore en placeholder:');
  for (const v of placeholderViolations) console.error(`  ${v.id} ${v.screen}`);
  process.exit(1);
}

const shotByFile = new Map((meta.shots ?? []).map((s) => [path.basename(s.path ?? ''), s]));

for (const fileName of expected) {
  const file = path.join(CAPTURES, fileName);
  const size = readPngSize(file);
  if (!size) {
    console.error(`qa:visual — signature PNG invalide: ${fileName}`);
    process.exit(1);
  }
  const vp = parseViewportFromName(fileName);
  if (vp && (vp.width !== size.width || vp.height !== size.height)) {
    console.error(
      `qa:visual — dimensions ${fileName}: attendu ${vp.width}x${vp.height}, lu ${size.width}x${size.height}`,
    );
    process.exit(1);
  }
  const hash = pngHash(file);
  const shot = shotByFile.get(fileName);
  if (shot?.pngHash && shot.pngHash !== hash) {
    console.error(`qa:visual — hash PNG divergent ${fileName} (meta ${shot.pngHash} ≠ fichier ${hash})`);
    process.exit(1);
  }
  if (shot?.captureStatus === 'mismatch') {
    console.error(`qa:visual — captureStatus mismatch: ${fileName}`);
    process.exit(1);
  }
  if (shot?.assertions?.includes('scroll-marker-missing') && shot?.captureStatus !== 'historical') {
    console.error(`qa:visual — capture sans marqueur obligatoire: ${fileName}`);
    process.exit(1);
  }
}

console.log(
  `qa:visual — OK (${expected.length} PNG · sha ${meta.gitSha.slice(0, 7)} · render types ${JSON.stringify(meta.byRenderType ?? {})})`,
);