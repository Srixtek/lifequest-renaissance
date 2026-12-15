#!/usr/bin/env node
/**
 * Copie captures smoke / émulateur vers le store masterpiece-redemption + grille HTML.
 *
 * Usage:
 *   node scripts/sync-masterpiece-redemption-store.mjs [artifactDir] [commitShort]
 *
 * Mapping smoke → after (aligné sur before/*-phase-a.png) :
 *   02-camp → 02-camp-phase-d.png
 *   07-journal → 07-journal-phase-d.png
 *   08-bilan → 08-bilan-phase-d.png
 *   09-accueil → 09-accueil-phase-d.png
 *   11-achievements → 11-achievements-phase-d.png
 */
import fs from 'fs';
import path from 'path';

const STORE =
  process.argv[4] ||
  '/cursor/stores/bc-a1167d28-b363-45dd-81da-abe99d485f64/media/masterpiece-redemption';
const artifactDir = path.resolve(process.argv[2] || 'android-internal-artifacts');
const commit = process.argv[3] || 'head';

const MAP = [
  ['02-camp.png', '02-camp-phase-d.png'],
  ['07-journal.png', '07-journal-phase-d.png'],
  ['08-bilan.png', '08-bilan-phase-d.png'],
  ['09-accueil.png', '09-accueil-phase-d.png'],
  ['11-achievements.png', '11-achievements-phase-d.png'],
  ['05-seven-habits.png', '05-habits-phase-d.png'],
  ['06-objectives.png', '06-objectives-phase-d.png'],
  ['04-chronos.png', '04-chronos-phase-d.png'],
];

const afterDir = path.join(STORE, 'after');
const beforeDir = path.join(STORE, 'before');
fs.mkdirSync(afterDir, { recursive: true });

const copied = [];
for (const [srcName, dstName] of MAP) {
  const src = path.join(artifactDir, srcName);
  if (!fs.existsSync(src)) continue;
  const dst = path.join(afterDir, dstName);
  fs.copyFileSync(src, dst);
  copied.push({ srcName, dstName });
}

const pairs = copied
  .map(({ dstName }) => {
    const base = dstName.replace('-phase-d.png', '-phase-a.png');
    const beforePath = path.join(beforeDir, base);
    const afterPath = path.join(afterDir, dstName);
    if (!fs.existsSync(beforePath) || !fs.existsSync(afterPath)) return null;
    return { label: base.replace('.png', ''), before: `../before/${base}`, after: `./${dstName}` };
  })
  .filter(Boolean);

const html = `<!DOCTYPE html>
<html lang="fr"><head><meta charset="utf-8"/><title>MASTERPIECE redemption — comparatif ${commit}</title>
<style>
body{font-family:system-ui,sans-serif;background:#111;color:#eee;padding:16px}
h1{font-size:18px} section{margin:24px 0;border-top:1px solid #333;padding-top:16px}
.row{display:flex;flex-wrap:wrap;gap:12px;align-items:flex-start}
.col{flex:1;min-width:280px} .col h3{font-size:13px;color:#aaa;margin:0 0 8px}
img{max-width:100%;border:1px solid #444;border-radius:8px}
</style></head><body>
<h1>Comparatif avant (Phase A) / après (Phase D) — commit ${commit}</h1>
<p>Source smoke : <code>${artifactDir}</code> · ${copied.length} PNG après copiés.</p>
${pairs
  .map(
    (p) => `<section><h2>${p.label}</h2><div class="row">
<div class="col"><h3>Avant</h3><img src="${p.before}" alt="avant"/></div>
<div class="col"><h3>Après (Lumière atelier)</h3><img src="${p.after}" alt="après"/></div>
</div></section>`,
  )
  .join('\n')}
</body></html>`;

fs.writeFileSync(path.join(STORE, `comparatif-phase-a-d-${commit}.html`), html);

const readme = `# Captures Phase D (${commit})

| Fichier | Écran |
|---------|-------|
${copied.map((c) => `| \`${c.dstName}\` | smoke \`${c.srcName}\` |`).join('\n')}

Base : émulateur internal QA, APK \`v1/lifestyle-05-masterpiece\` @ \`${commit}\`.
Données : parcours smoke (upgrade U1 + seed synthétique / M0) — pour grille complète fixture 90j, importer \`qa/fixtures/lifestyle-redemption-gate.lqbackup\` puis rejouer navigation manuelle ou script dédié.
`;

fs.writeFileSync(path.join(afterDir, 'README.md'), readme);
console.log(`sync-masterpiece-redemption-store: ${copied.length} fichiers → ${afterDir}`);
console.log(`comparatif: ${path.join(STORE, `comparatif-phase-a-d-${commit}.html`)}`);