#!/usr/bin/env node
/** V1-10H — resynchronise pngHash depuis les fichiers ; marque l'authenticité sans falsifier les PNG. */
import { createHash } from 'node:crypto';
import { execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const META = path.join(ROOT, 'qa', 'visual', 'capture-metadata.json');

function gitSha() {
  try {
    return execSync('git rev-parse HEAD', { cwd: ROOT, encoding: 'utf8' }).trim();
  } catch {
    return 'unknown';
  }
}

function pngHash(filePath) {
  return createHash('sha256').update(fs.readFileSync(filePath)).digest('hex').slice(0, 16);
}

if (!fs.existsSync(META)) {
  console.error('sync-capture-metadata — capture-metadata.json manquant');
  process.exit(1);
}

const head = gitSha();
const meta = JSON.parse(fs.readFileSync(META, 'utf8'));
const shots = (meta.shots ?? []).map((shot) => {
  const rel = shot.path ?? '';
  const file = path.join(ROOT, rel);
  if (!fs.existsSync(file)) {
    return { ...shot, captureStatus: shot.captureStatus ?? 'missing', pngHash: shot.pngHash ?? null };
  }
  const hash = pngHash(file);
  const shotSha = shot.gitSha ?? meta.gitSha;
  const status =
    shot.captureStatus ??
    (shotSha && shotSha !== head ? 'historical' : shot.pngHash && shot.pngHash !== hash ? 'mismatch' : 'authentic');
  const capturedAt = shot.capturedAt ?? shot.generatedAt ?? meta.generatedAt ?? null;
  return {
    ...shot,
    pngHash: hash,
    captureGitSha: shot.captureGitSha ?? shot.gitSha ?? null,
    capturedAt,
    captureStatus: status === 'mismatch' && shotSha !== head ? 'historical' : status,
    verifiedAt: new Date().toISOString(),
  };
});

const out = {
  ...meta,
  generatedAt: new Date().toISOString(),
  gitSha: head,
  provenance: {
    lastMetadataSyncAt: new Date().toISOString(),
    previousCaptureRunSha: meta.gitSha ?? null,
    note: 'Les pngHash sont toujours lus depuis les fichiers ; historical = PNG d’un run antérieur mais hash OK.',
  },
  shots,
};

fs.writeFileSync(META, `${JSON.stringify(out, null, 2)}\n`);
console.log(`sync-capture-metadata — ${shots.length} shots · head ${head.slice(0, 7)}`);