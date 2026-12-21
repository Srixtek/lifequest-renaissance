#!/usr/bin/env node
/**
 * Copie captures smoke / émulateur vers le store masterpiece-redemption + grilles HTML.
 *
 * Usage:
 *   node scripts/sync-masterpiece-redemption-store.mjs [artifactDir] [commitShort]
 *
 * Comparatif canonique Phase A↔D : comparatif-phase-a-d-<sha>.html
 * Grille Phase E étendue : comparatif-phase-e-<sha>.html
 * CI retry : push hors internal/ déclenche Android Internal QA (smoke → sync store).
 */
import fs from 'fs';
import path from 'path';

const STORE =
  process.argv[4] ||
  '/cursor/stores/bc-a1167d28-b363-45dd-81da-abe99d485f64/media/masterpiece-redemption';
const artifactDir = path.resolve(process.argv[2] || 'android-internal-artifacts');
const commit = process.argv[3] || 'head';
const nonValidated =
  commit.includes('non-valide') || process.env.SYNC_NON_VALIDATED === '1';

/** Paires avant (Phase A) / après (Phase D) — noms alignés sur before/*-phase-a.png */
const PAIR_MAP = [
  ['02-camp.png', '02-camp-phase-d.png'],
  ['07-journal.png', '07-journal-phase-d.png'],
  ['08-bilan.png', '08-bilan-phase-d.png'],
  ['09-accueil.png', '09-accueil-phase-d.png'],
  ['11-achievements.png', '11-achievements-phase-d.png'],
  ['05-seven-habits.png', '05-habits-phase-d.png'],
  ['06-objectives.png', '06-objectives-phase-d.png'],
  ['04-chronos.png', '04-chronos-phase-d.png'],
];

/** Phase E — pas de « before » historique ; copie directe smoke → after/ */
const PHASE_E_MAP = [
  ['18-settings.png', '10-settings-phase-e.png'],
  ['15-m0-export.png', '10-backup-phase-e.png'],
  ['19-appearance.png', '10-appearance-phase-e.png'],
  ['20-accueil-missions.png', '03-missions-phase-e.png'],
  ['12-m0-journal.png', '07-journal-m0-phase-e.png'],
  ['tracker-vape.png', 'tracker-vape-phase-e.png'],
  ['tracker-alcool.png', 'tracker-alcool-phase-e.png'],
  ['tracker-sport.png', 'tracker-sport-phase-e.png'],
  ['tracker-proches.png', 'tracker-proches-phase-e.png'],
  ['tracker-sans_ecran.png', 'tracker-sans-ecran-phase-e.png'],
  ['tracker-porn.png', 'tracker-porn-phase-e.png'],
  ['tracker-divers.png', 'tracker-divers-phase-e.png'],
  ['theme-emeraude.png', 'theme-emeraude-phase-e.png'],
  ['theme-saphir.png', 'theme-saphir-phase-e.png'],
  ['theme-rubis.png', 'theme-rubis-phase-e.png'],
  ['theme-obsidienne.png', 'theme-obsidienne-phase-e.png'],
  ['theme-amethyste.png', 'theme-amethyste-phase-e.png'],
  ['theme-ambre.png', 'theme-ambre-phase-e.png'],
];

/** Checkpoint 2 — pilotes DA Nocturne (Accueil / Habitudes / Bilan). */
const PILOT_NOCTURNE_MAP = [
  ['pilot-nocturne-accueil.png', 'pilot-nocturne-accueil.png'],
  ['pilot-nocturne-habitudes.png', 'pilot-nocturne-habitudes.png'],
  ['pilot-nocturne-bilan.png', 'pilot-nocturne-bilan.png'],
];

const afterDir = path.join(STORE, 'after');
const pilotDir = path.join(STORE, 'pilots-nocturne');
const beforeDir = path.join(STORE, 'before');
fs.mkdirSync(afterDir, { recursive: true });

const copied = [];
for (const [srcName, dstName] of PAIR_MAP) {
  const src = path.join(artifactDir, srcName);
  if (!fs.existsSync(src)) continue;
  fs.copyFileSync(src, path.join(afterDir, dstName));
  copied.push({ srcName, dstName, kind: 'pair' });
}

const phaseE = [];
for (const [srcName, dstName] of PHASE_E_MAP) {
  const src = path.join(artifactDir, srcName);
  if (!fs.existsSync(src)) continue;
  fs.copyFileSync(src, path.join(afterDir, dstName));
  phaseE.push({ srcName, dstName });
}

fs.mkdirSync(pilotDir, { recursive: true });
const pilots = [];
for (const [srcName, dstName] of PILOT_NOCTURNE_MAP) {
  const src = path.join(artifactDir, srcName);
  if (!fs.existsSync(src)) continue;
  const dest = path.join(pilotDir, dstName);
  fs.copyFileSync(src, dest);
  pilots.push({ srcName, dstName });
}
if (nonValidated && pilots.length > 0) {
  const pilotReadme = `# Pilotes DA Nocturne — NON VALIDÉS

Source artefact : commit/run référencé dans README racine (\`${commit}\`).
Ne pas confondre avec une validation checkpoint 2 complète.

| Fichier | Rôle |
|---------|------|
${pilots.map((p) => `| \`${p.dstName}\` | smoke \`${p.srcName}\` |`).join('\n')}
`;
  fs.writeFileSync(path.join(pilotDir, 'README.md'), pilotReadme);
}

const pairs = copied
  .filter((c) => c.kind === 'pair')
  .map(({ dstName }) => {
    const base = dstName.replace('-phase-d.png', '-phase-a.png');
    const beforePath = path.join(beforeDir, base);
    const afterPath = path.join(afterDir, dstName);
    if (!fs.existsSync(beforePath) || !fs.existsSync(afterPath)) return null;
    return { label: base.replace('.png', ''), before: `before/${base}`, after: `after/${dstName}` };
  })
  .filter(Boolean);

const onlyAfter = [
  ...copied.filter((c) => {
    const base = c.dstName.replace('-phase-d.png', '-phase-a.png');
    return !fs.existsSync(path.join(beforeDir, base));
  }),
  ...phaseE.map((e) => ({ dstName: e.dstName, srcName: e.srcName })),
].map(({ dstName, srcName }) => ({
  label: dstName.replace('.png', ''),
  after: `after/${dstName}`,
  smoke: srcName,
}));

function htmlShell(title, intro, body) {
  return `<!DOCTYPE html>
<html lang="fr"><head><meta charset="utf-8"/><title>${title}</title>
<style>
body{font-family:system-ui,sans-serif;background:#111;color:#eee;padding:16px;max-width:1400px;margin:0 auto}
h1{font-size:18px} section{margin:24px 0;border-top:1px solid #333;padding-top:16px}
.row{display:flex;flex-wrap:wrap;gap:12px;align-items:flex-start}
.col{flex:1;min-width:280px} .col h3{font-size:13px;color:#aaa;margin:0 0 8px}
img{max-width:100%;border:1px solid #444;border-radius:8px}
.missing{color:#f6a;color:#f6a;font-size:13px}
table{border-collapse:collapse;font-size:13px;margin:12px 0}
td,th{border:1px solid #444;padding:6px 10px;text-align:left}
</style></head><body>
<h1>${title}</h1>
<p>${intro}</p>
${body}
</body></html>`;
}

const pairSections = pairs
  .map(
    (p) => `<section><h2>${p.label}</h2><div class="row">
<div class="col"><h3>Avant (Phase A)</h3><img src="../${p.before}" alt="avant"/></div>
<div class="col"><h3>Après (Phase D/E smoke)</h3><img src="../${p.after}" alt="après"/></div>
</div></section>`,
  )
  .join('\n');

const adHtml = onlyAfter.length
  ? `<section><h2>Phase E — sans comparatif « avant »</h2>
<p>Données smoke CI (profil synthétique + parcours M0). Pour grille 90j : <code>qa/fixtures/lifestyle-redemption-gate.lqbackup</code>.</p>
${onlyAfter
  .map(
    (p) => `<section><h3>${p.label}</h3><p class="missing">smoke: <code>${p.smoke}</code></p>
<img src="../${p.after}" alt="${p.label}"/></section>`,
  )
  .join('\n')}
</section>`
  : '';

const validationBanner = nonValidated
  ? `<p style="color:#f6a;border:1px solid #f6a;padding:12px;border-radius:8px"><strong>NON VALIDÉ</strong> — captures issues d’un smoke incomplet ou non revu propriétaire. Ne pas utiliser pour rollout DA.</p>`
  : '';

const pilotSection =
  pilots.length > 0
    ? `<section><h2>Pilotes DA — Nocturne cabinet (checkpoint 2)</h2>
${validationBanner}
<p>Accueil · Habitudes · Bilan — validation propriétaire avant rollout.</p>
<div class="row">
${pilots
  .map(
    (p) => `<div class="col"><h3>${p.dstName.replace('.png', '').replace(/-/g, ' ')}</h3>
<img src="../pilots-nocturne/${p.dstName}" alt="${p.dstName}"/></div>`,
  )
  .join('\n')}
</div></section>`
    : '';

const phaseEChecklist = `
<section><h2>Grille Phase E — couverture</h2>
<table>
<tr><th>Exigence</th><th>Preuve</th></tr>
<tr><td>5 onglets</td><td>02-camp, 04-chronos, 05-habits, 07-journal, 08-bilan (+ 09-accueil, 06-objectives)</td></tr>
<tr><td>7 trackers</td><td>${phaseE.filter((e) => e.dstName.startsWith('tracker-')).length}/7 PNG <code>tracker-*-phase-e.png</code> (sinon prochain smoke)</td></tr>
<tr><td>Objectifs / routines</td><td><code>06-objectives-phase-d.png</code> (missions + perso + routines)</td></tr>
<tr><td>Succès</td><td><code>11-achievements-phase-d.png</code></td></tr>
<tr><td>Paramètres / sauvegardes</td><td><code>10-settings-phase-e.png</code>, <code>10-backup-phase-e.png</code></td></tr>
<tr><td>6 thèmes</td><td>${phaseE.filter((e) => e.dstName.startsWith('theme-')).length}/6 PNG ou Jest <code>assertAllMasterpieceSemanticThemes</code></td></tr>
<tr><td>Missions accueil (Phase A)</td><td><code>03-missions-phase-e.png</code></td></tr>
</table></section>`;

fs.writeFileSync(
  path.join(STORE, `comparatif-phase-a-d-${commit}.html`),
  htmlShell(
    `MASTERPIECE redemption — comparatif Phase A/D — ${commit}`,
    `Source smoke : <code>${artifactDir}</code> · ${copied.length} PNG phase D · ${pairs.length} paires avant/après.`,
    pairSections || '<p>Aucune paire avant/après complète.</p>',
  ),
);

fs.writeFileSync(
  path.join(STORE, `comparatif-phase-e-${commit}.html`),
  htmlShell(
    `MASTERPIECE redemption — grille Phase E — ${commit}`,
    `Comparatif étendu (onglets, trackers, thèmes, M0). Commit smoke <strong>${commit}</strong>.`,
    pilotSection + pairSections + adHtml + phaseEChecklist,
  ),
);

const readme = `# MASTERPIECE REDEMPTION — captures

${nonValidated ? '> **STATUT : NON VALIDÉ** — smoke incomplet (ex. run 50490785697 / \`f1d2ada\`). Pilotes DA à relecture propriétaire uniquement.\n' : ''}
Comparatifs : \`comparatif-phase-a-d-${commit}.html\` (A↔D) · \`comparatif-phase-e-${commit}.html\` (grille E).

Smoke canonique : commit **${commit}** · sync \`node scripts/sync-masterpiece-redemption-store.mjs <artefacts> ${commit}\`

| Dossier | Contenu |
|---------|---------|
| \`before/\` | Phase A (émulateur historique, partiel) |
| \`after/\` | Phase D (\`*-phase-d.png\`) + Phase E (\`*-phase-e.png\`) |

## Fichiers après sync

| Fichier | Source smoke |
|---------|----------------|
${[...copied.map((c) => `| \`${c.dstName}\` | \`${c.srcName}\` |`), ...phaseE.map((e) => `| \`${e.dstName}\` | \`${e.srcName}\` |`)].join('\n')}

**Pas de GitHub Release** tant que le propriétaire n'a pas validé les captures.

Fixture 90j : \`qa/fixtures/lifestyle-redemption-gate.lqbackup\` (export Jest Phase B).
`;

fs.writeFileSync(path.join(STORE, 'README.md'), readme);

const afterReadme = `# Captures after (${commit})

Voir README racine + comparatif Phase E.
`;
fs.writeFileSync(path.join(afterDir, 'README.md'), afterReadme);

console.log(
  `sync-masterpiece-redemption-store: ${copied.length} phase-d, ${phaseE.length} phase-e, ${pilots.length} pilots → ${STORE}`,
);
console.log(`comparatif A/D: ${path.join(STORE, `comparatif-phase-a-d-${commit}.html`)}`);
console.log(`comparatif E: ${path.join(STORE, `comparatif-phase-e-${commit}.html`)}`);