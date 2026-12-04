#!/usr/bin/env node
/** V1-10H-R2 — validation captures « actuelles » (hors statut historical). */
import { createHash } from 'node:crypto';
import { execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { computeVisualRenderFingerprint } from './visual-render-fingerprint.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const CAPTURES = path.join(ROOT, 'qa', 'visual', 'captures');
const META = path.join(ROOT, 'qa', 'visual', 'capture-metadata.json');

function headSha() {
  try {
    return execSync('git rev-parse HEAD', { cwd: ROOT, encoding: 'utf8' }).trim();
  } catch {
    return null;
  }
}

function pngHash(filePath) {
  return createHash('sha256').update(fs.readFileSync(filePath)).digest('hex').slice(0, 16);
}

if (!fs.existsSync(META)) {
  console.error('qa:visual:current — capture-metadata.json manquant');
  process.exit(1);
}

const meta = JSON.parse(fs.readFileSync(META, 'utf8'));
const head = headSha();
const expectedFingerprint = computeVisualRenderFingerprint();
const metaFp = meta.renderSourceFingerprint ?? meta.provenance?.renderSourceFingerprint ?? null;
if (metaFp && metaFp !== expectedFingerprint) {
  console.error(
    `qa:visual:current — empreinte sources divergente (meta ${metaFp} ≠ courant ${expectedFingerprint})`,
  );
  process.exit(1);
}
if (!metaFp) {
  console.error('qa:visual:current — renderSourceFingerprint manquant dans capture-metadata.json');
  process.exit(1);
}
const shots = (meta.shots ?? []).filter(
  (s) => s.captureStatus !== 'historical' && s.captureStatus !== 'loading' && s.captureStatus !== 'invalid',
);
const excludedLoading = (meta.shots ?? []).filter((s) => s.captureStatus === 'loading' || s.captureStatus === 'invalid');
if (excludedLoading.length) {
  console.log(
    `qa:visual:current — ${excludedLoading.length} capture(s) exclue(s) (loading/invalid, non validées)`,
  );
}

if (!shots.length) {
  console.error(
    'qa:visual:current — NON VALIDÉ : aucune capture « current » au HEAD (toutes historical ou manifest vide)',
  );
  process.exit(1);
}

let failed = false;
for (const shot of shots) {
  const fileName = path.basename(shot.path ?? '');
  if (!fileName) continue;
  const file = path.join(CAPTURES, fileName);
  if (!fs.existsSync(file)) {
    console.error(`qa:visual:current — fichier manquant: ${fileName}`);
    failed = true;
    continue;
  }
  const hash = pngHash(file);
  if (shot.pngHash && shot.pngHash !== hash) {
    console.error(`qa:visual:current — PNG obsolète ${fileName} (meta ${shot.pngHash} ≠ ${hash})`);
    failed = true;
  }
  const shotSha = shot.captureGitSha ?? shot.gitSha;
  const fingerprintOk = metaFp === expectedFingerprint;
  if (
    !fingerprintOk &&
    head &&
    shotSha &&
    shotSha !== head &&
    shot.captureStatus === 'current'
  ) {
    console.error(`qa:visual:current — captureGitSha divergent ${fileName} (${shotSha} ≠ HEAD ${head})`);
    failed = true;
  }
  if (shot.captureStatus === 'mismatch') {
    console.error(`qa:visual:current — captureStatus mismatch: ${fileName}`);
    failed = true;
  }
  if (Array.isArray(shot.assertions) && shot.assertions.includes('visual-qa-loading')) {
    console.error(`qa:visual:current — assertion visual-qa-loading interdite: ${fileName}`);
    failed = true;
  }
  if (shot.captureStatus === 'current' && !shot.pngHash) {
    console.error(`qa:visual:current — pngHash manquant pour capture current: ${fileName}`);
    failed = true;
  }
}

if (failed) process.exit(1);
console.log(`qa:visual:current — OK (${shots.length} captures non-historiques vérifiées)`);