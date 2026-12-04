#!/usr/bin/env node
/** V1-10H-R2 — intégrité captures historiques (SC01/SC05) sans exiger la fraîcheur globale. */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const META = path.join(ROOT, 'qa', 'visual', 'capture-metadata.json');

if (!fs.existsSync(META)) {
  console.error('qa:visual:integrity — capture-metadata.json manquant');
  process.exit(1);
}

const meta = JSON.parse(fs.readFileSync(META, 'utf8'));
const shots = meta.shots ?? [];
const historical = shots.filter((s) => s.captureId === 'SC01' || s.captureId === 'SC05');

if (historical.length < 4) {
  console.error(`qa:visual:integrity — ${historical.length} capture(s) SC01/SC05 (attendu ≥ 4)`);
  process.exit(1);
}

let failed = false;
for (const shot of historical) {
  if (shot.captureStatus !== 'historical') {
    console.error(`qa:visual:integrity — ${shot.captureId} doit rester historical`);
    failed = true;
  }
  if (!shot.assertions?.includes('scroll-marker-missing')) {
    console.error(`qa:visual:integrity — scroll-marker-missing manquant sur ${shot.path ?? shot.captureId}`);
    failed = true;
  }
  if (!(shot.captureGitSha ?? shot.gitSha)) {
    console.error(`qa:visual:integrity — captureGitSha manquant sur capture historique`);
    failed = true;
  }
}

if (failed) process.exit(1);
console.log(`qa:visual:integrity — OK (${historical.length} captures historiques SC01/SC05)`);