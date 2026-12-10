#!/usr/bin/env node
import fs from 'fs';
import path from 'path';

const outDir =
  process.argv[2] ||
  '/cursor/stores/bc-a1167d28-b363-45dd-81da-abe99d485f64/media/lifestyle-05-masterpiece-captures';

const PREVIEW = {
  emeraude: { bg: '#0f1f1c', card: '#1a332e', ink: '#e6f2ed', gold: '#f0d878', accent: '#5ecf9e' },
  saphir: { bg: '#0c1628', card: '#152238', ink: '#e8eef8', gold: '#8ec5ff', accent: '#6aa8ff' },
  rubis: { bg: '#241018', card: '#3a1824', ink: '#f8ecef', gold: '#ff9eb8', accent: '#ff7a9a' },
  obsidienne: { bg: '#121214', card: '#1e1e22', ink: '#ececf0', gold: '#c9b896', accent: '#a8a8b0' },
  amethyste: { bg: '#1a1228', card: '#2a1c3d', ink: '#f0e8fa', gold: '#d4a8ff', accent: '#b888ff' },
  ambre: { bg: '#241a0c', card: '#3d2a14', ink: '#faf4e8', gold: '#ffc866', accent: '#ffb347' },
};
const widths = [320, 360, 393];
const tabs = [
  { id: 'accueil', label: 'Accueil', sample: '★ 110 · points + chronos (layout R4)' },
  { id: 'objectifs', label: 'Objectifs', sample: 'Missions · ListRow · FilterChip' },
  { id: 'journal', label: 'Journal', sample: 'MasterpieceField · chips humeur' },
  { id: 'bilan', label: 'Bilan', sample: 'MetricTile · chips catégorie' },
  { id: 'parametres', label: 'Paramètres', sample: 'Sections embedded · export/reset' },
];

fs.mkdirSync(outDir, { recursive: true });

function miniScreen(theme, w, tab) {
  const p = PREVIEW[theme];
  return `<div style="width:${w}px;border:1px solid #444;border-radius:10px;overflow:hidden;margin:6px;background:${p.bg}">
<div style="padding:10px 12px;font:700 12px system-ui;color:${p.ink};border-bottom:1px solid ${p.gold}33">${tab.label} · ${theme}</div>
<div style="margin:8px;padding:10px;border-radius:8px;background:${p.card};border:1px solid ${p.gold}44;color:${p.ink};font:600 11px system-ui">${tab.sample}</div>
<div style="margin:0 8px 8px;padding:8px;border-radius:8px;background:${p.card};border:1px solid ${p.accent}55;color:${p.gold};font:500 10px system-ui">Carte DS · ${w}dp</div>
</div>`;
}

const themeSections = Object.keys(PREVIEW)
  .map((name) => {
    const row = widths.map((w) => tabs.map((tab) => miniScreen(name, w, tab)).join('')).join('');
    return `<section style="margin-bottom:28px"><h2 style="font:700 16px system-ui;color:#ddd;text-transform:capitalize">${name}</h2><div style="display:flex;flex-wrap:wrap">${row}</div></section>`;
  })
  .join('');

const html = `<!DOCTYPE html><html><head><meta charset="utf-8"/><title>MASTERPIECE M1 — planches H</title></head>
<body style="background:#080808;color:#eee;font-family:system-ui;padding:20px;max-width:1600px">
<h1>LIFESTYLE 05 — M1 planches (6 thèmes × 3 largeurs × 5 onglets)</h1>
<p style="color:#aaa;max-width:720px">Référence visuelle tokens sémantiques. Captures device natives à comparer ; contenu fonctionnel inchangé (pas de suppression feature).</p>
${themeSections}
<p style="color:#888;font-size:12px">Généré par scripts/lifestyle-masterpiece-theme-plates.mjs — jalon M1 complet.</p>
</body></html>`;

const outPath = path.join(outDir, 'theme-plates-reference.html');
fs.writeFileSync(outPath, html);
console.log('Wrote', outPath);