#!/usr/bin/env node
/** V1-10E — échoue si une capture requise du manifest est absente. */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const CAPTURES = path.join(ROOT, 'qa', 'visual', 'captures');
const MANIFEST = path.join(ROOT, 'src', 'qa', 'visualCaptureManifest.ts');

const src = fs.readFileSync(MANIFEST, 'utf8');
const expected = [];
const re = /id:\s*'(A\d{2}|R\d{2})'[\s\S]*?viewports:\s*(BASE_VP|WIDE_VP)/g;
let m;
while ((m = re.exec(src))) {
  const id = m[1];
  const wide = m[2] === 'WIDE_VP';
  const vps = wide
    ? ['narrow-320x640', 'classic-360x800', 'tall-393x852', 'wide-412x915']
    : ['classic-360x800', 'tall-393x852'];
  for (const vp of vps) {
    expected.push(`${id}-${vp}.png`);
  }
}

const missing = expected.filter((f) => !fs.existsSync(path.join(CAPTURES, f)));
if (missing.length) {
  console.error(`qa:visual — ${missing.length} capture(s) manquante(s):`);
  for (const f of missing.slice(0, 20)) console.error(`  ${f}`);
  process.exit(1);
}
console.log(`qa:visual — OK (${expected.length} captures sous qa/visual/captures/)`);