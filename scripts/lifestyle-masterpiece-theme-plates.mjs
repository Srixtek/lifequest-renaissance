#!/usr/bin/env node
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const outDir =
  process.argv[2] ||
  '/cursor/stores/bc-a1167d28-b363-45dd-81da-abe99d485f64/media/lifestyle-05-masterpiece-captures';

const PREVIEW = {
  emeraude: { bg: '#0f1f1c', card: '#1a332e', ink: '#e6f2ed', gold: '#f0d878' },
  saphir: { bg: '#0c1628', card: '#152238', ink: '#e8eef8', gold: '#8ec5ff' },
  rubis: { bg: '#241018', card: '#3a1824', ink: '#f8ecef', gold: '#ff9eb8' },
  obsidienne: { bg: '#121214', card: '#1e1e22', ink: '#ececf0', gold: '#c9b896' },
  amethyste: { bg: '#1a1228', card: '#2a1c3d', ink: '#f0e8fa', gold: '#d4a8ff' },
  ambre: { bg: '#241a0c', card: '#3d2a14', ink: '#faf4e8', gold: '#ffc866' },
};
const widths = [320, 360, 393];

fs.mkdirSync(outDir, { recursive: true });

const panels = Object.entries(PREVIEW)
  .flatMap(([name, p]) =>
    widths.map(
      (w) => `<div style="width:${w}px;border:1px solid #555;border-radius:12px;overflow:hidden;margin:8px">
<h3 style="margin:8px;font:600 13px sans-serif;color:#ccc">${name} · ${w}dp</h3>
<div style="background:${p.bg};color:${p.ink};padding:12px;font-weight:700">★ 110 · Accueil MASTERPIECE</div>
<div style="background:${p.card};color:${p.ink};margin:8px;padding:12px;border-radius:10px;border:1px solid ${p.gold}55">Carte points +5</div></div>`,
    ),
  )
  .join('');

const html = `<!DOCTYPE html><html><head><meta charset="utf-8"/><title>MASTERPIECE thèmes</title></head>
<body style="background:#0a0a0a;color:#eee;font-family:system-ui;padding:16px">
<h1>LIFESTYLE 05 — planches 6 thèmes × 3 largeurs</h1>
<div style="display:flex;flex-wrap:wrap">${panels}</div>
<p>Planches référence M1 — Paramètres DS, ListRow hub/quêtes, champs MasterpieceField (jalon ~75%). Captures device à compléter.</p></body></html>`;

const outPath = path.join(outDir, 'theme-plates-reference.html');
fs.writeFileSync(outPath, html);
console.log('Wrote', outPath);