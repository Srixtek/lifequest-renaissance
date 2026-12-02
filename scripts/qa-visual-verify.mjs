#!/usr/bin/env node
/** V1-10E-R — captures requises + metadata + kind production. */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const CAPTURES = path.join(ROOT, 'qa', 'visual', 'captures');
const CONFIG = path.join(ROOT, 'qa', 'visual', 'visual-qa-config.json');
const META = path.join(ROOT, 'qa', 'visual', 'capture-metadata.json');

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

console.log(
  `qa:visual — OK (${expected.length} PNG · sha ${meta.gitSha.slice(0, 7)} · render types ${JSON.stringify(meta.byRenderType ?? {})})`,
);