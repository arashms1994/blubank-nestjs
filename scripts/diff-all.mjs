#!/usr/bin/env node
/**
 * diff-all — the pixel-perfect scoreboard.
 * Runs design-diff for every screen in design/screen-map.json, in light and dark,
 * and writes .design-diff/SCOREBOARD.md.
 *
 *   node scripts/diff-all.mjs                 # everything (≈ 106 captures, a few minutes)
 *   node scripts/diff-all.mjs E03 E04         # only these screen ids
 *   node scripts/diff-all.mjs E03 --theme dark
 *   node scripts/diff-all.mjs --base http://localhost:3001
 *
 * The app must be running (pnpm --filter frontend dev, or build + start for stable numbers).
 *
 * Only states with a `url` are measured: those of a feature still in development, opened
 * through its dev-only ?fixture= link. A released feature has no fixtures; its states are
 * measured by apps/frontend/e2e/design.spec.ts instead (ADR-020).
 */
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { join } from 'node:path';

const argv = process.argv.slice(2);
const flag = k => { const i = argv.indexOf(`--${k}`); return i >= 0 ? argv[i + 1] : undefined; };
const ids = argv.filter((a, i) => /^E\d\d$/i.test(a) && !argv[i - 1]?.startsWith('--')).map(a => a.toUpperCase());
const themes = flag('theme') ? [flag('theme')] : ['light', 'dark'];

const map = JSON.parse(readFileSync('design/screen-map.json', 'utf8'));
const base = flag('base') ?? process.env.DESIGN_BASE_URL ?? map.baseUrl;
const chosen = map.screens.filter(s => !ids.length || ids.includes(s.id));
const screens = chosen.filter(s => s.url);
if (screens.length < chosen.length) {
  console.log(`${chosen.length - screens.length} state(s) without a ?fixture= url skipped: measure them with pnpm --filter frontend exec playwright test e2e/design.spec.ts\n`);
}

const rows = [];
for (const s of screens) {
  for (const theme of themes) {
    const ref = join('design/screens', theme, s.file);
    const out = join('.design-diff', theme, s.file.replace('.png', ''));
    const args = ['scripts/design-diff.mjs', '--url', base + s.url, '--ref', ref, '--scale', '2', '--theme', theme, '--out', out];
    if (s.wait) args.push('--wait', s.wait);
    if (s.mask?.length) args.push('--mask', s.mask.join(','));
    const r = spawnSync(process.execPath, args, { encoding: 'utf8' });
    let rep = null;
    try { rep = JSON.parse(readFileSync(join(out, 'report.json'), 'utf8')); } catch {}
    const pct = rep ? rep.mismatchPct : null;
    const close = rep && rep.hint.startsWith('Close match');
    const status = !rep ? '💥 error' : close ? '✅' : s.knownDiff ? '🟡 known' : pct < 5 ? '🟠' : '🔴';
    rows.push({ id: s.id, file: s.file, theme, pct, dh: rep?.size.heightDeltaPx ?? '', status, out, err: !rep ? (r.stderr || r.stdout).trim().split('\n').slice(-2).join(' ') : '' });
    console.log(`${status.padEnd(9)} ${theme.padEnd(5)} ${s.file.padEnd(36)} ${pct ?? '—'}%`);
  }
}

const done = rows.filter(r => r.status === '✅').length;
const md = [
  `# Pixel-perfect scoreboard`,
  ``,
  `${new Date().toISOString()} · base ${base} · **${done}/${rows.length} close matches**`,
  ``,
  `✅ close match · 🟡 intentional difference (see design/screen-map.json knownDiff) · 🟠 < 5% · 🔴 ≥ 5% · 💥 page failed`,
  ``,
  `| | Screen | Theme | Mismatch | Height Δ | Compare |`,
  `|---|---|---|---|---|---|`,
  ...rows.map(r => `| ${r.status} | ${r.file.replace('.png', '')} | ${r.theme} | ${r.pct ?? '—'}% | ${r.dh} | ${r.err || r.out + '/compare.png'} |`),
].join('\n');
mkdirSync('.design-diff', { recursive: true });
writeFileSync('.design-diff/SCOREBOARD.md', md);
console.log(`\n${done}/${rows.length} close matches → .design-diff/SCOREBOARD.md`);
