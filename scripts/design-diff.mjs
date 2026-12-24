#!/usr/bin/env node
/**
 * design-diff — screenshot a running page and compare it against a Figma frame export.
 *
 * Needs only Playwright (already in the repo for e2e). No pixelmatch / pngjs.
 *
 * Usage:
 *   node scripts/design-diff.mjs --url http://localhost:3000/enroll \
 *        --ref docs/design/enrollment/frames/01-form.desktop@1x.png
 *
 * Options:
 *   --url <url>            page to capture (required)
 *   --ref <png>            Figma frame export (required)
 *   --scale <n>            export scale of the ref PNG (1 or 2). Default: read from "@2x" in the file name, else 1
 *   --out <dir>            output dir. Default: .design-diff/<ref-name>
 *   --wait <selector>      wait for this selector before capturing
 *   --mask <selectors>     comma-separated selectors; their boxes are painted magenta on BOTH images and ignored
 *                          (dynamic content, live camera, brand words that intentionally differ)
 *   --viewport-height <n>  force viewport height (CSS px). Default: frame height if <= 1200, else 900 + full-page capture
 *   --threshold <0-255>    per-channel tolerance before a pixel counts as different. Default: 32
 *   --locale <tag>         default fa-IR   ·   --tz <iana>  default Asia/Tehran
 *   --dir <rtl|ltr>        force document direction (handy if the page reads it from a cookie)
 *   --theme <light|dark>   emulates prefers-color-scheme AND sets <html data-theme="..."> + class "dark"
 *                          before the app loads (covers Tailwind's class strategy, data-theme and media-query setups).
 *                          Default: read from the ref path (/dark/ or .dark. → dark), else light
 *
 * Output (in --out):
 *   actual.png    what the browser rendered
 *   diff.png      red = differs from the design, faded = matches
 *   compare.png   design | actual | diff side by side  ← look at this one
 *   report.json   mismatch %, size mismatch, and the worst horizontal bands
 *
 * Exit code: 0 always (it's a measuring tool, not a gate). Read report.json / stdout.
 */
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { basename, join, resolve } from 'node:path';

// ---------- args ----------
const args = {};
for (let i = 2; i < process.argv.length; i++) {
  const a = process.argv[i];
  if (!a.startsWith('--')) continue;
  const key = a.slice(2);
  const next = process.argv[i + 1];
  if (next === undefined || next.startsWith('--')) args[key] = true;
  else { args[key] = next; i++; }
}
if (!args.url || !args.ref) {
  console.error('Usage: node scripts/design-diff.mjs --url <url> --ref <figma-frame.png> [--scale 2] [--wait sel] [--mask "sel1,sel2"]');
  process.exit(1);
}

const refPath = resolve(args.ref);
const refBuf = readFileSync(refPath);
if (refBuf.toString('ascii', 12, 16) !== 'IHDR') {
  console.error(`Not a PNG: ${refPath}`);
  process.exit(1);
}
const refW = refBuf.readUInt32BE(16);
const refH = refBuf.readUInt32BE(20);
const scale = Number(args.scale ?? (/@2x/i.test(refPath) ? 2 : /@3x/i.test(refPath) ? 3 : 1));
const threshold = Number(args.threshold ?? 32);

const cssW = Math.round(refW / scale);
const cssH = Math.round(refH / scale);
const forcedVH = args['viewport-height'] ? Number(args['viewport-height']) : null;
const fullPage = forcedVH ? true : cssH > 1200;
const viewport = { width: cssW, height: forcedVH ?? (fullPage ? 900 : cssH) };

const outDir = resolve(args.out ?? join('.design-diff', basename(refPath, '.png')));
mkdirSync(outDir, { recursive: true });

// ---------- playwright (works with either @playwright/test or playwright) ----------
let chromium;
try { ({ chromium } = await import('@playwright/test')); }
catch { ({ chromium } = await import('playwright')); }

const browser = await chromium.launch({
  // fake camera/mic so video screens render the same green test pattern as the reference shots
  args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'],
});
try {
  const theme = args.theme ?? (/[\\/.]dark[\\/.]/i.test(refPath) ? 'dark' : 'light');
  const ctx = await browser.newContext({ viewport, deviceScaleFactor: scale, reducedMotion: 'reduce', colorScheme: theme,
    locale: args.locale ?? 'fa-IR', timezoneId: args.tz ?? 'Asia/Tehran',
    permissions: ['camera', 'microphone'] });
  await ctx.addInitScript(t => {
    try { localStorage.setItem('theme', t); } catch {}
    const apply = () => {
      const el = document.documentElement;
      if (!el) return;
      el.dataset.theme = t;
      el.classList.toggle('dark', t === 'dark');
      el.classList.toggle('light', t === 'light');
    };
    apply();
    document.addEventListener('DOMContentLoaded', apply);
  }, theme);
  const page = await ctx.newPage();
  await page.goto(args.url, { waitUntil: 'networkidle' });
  if (args.dir) await page.evaluate(d => { document.documentElement.dir = d; }, args.dir);
  if (args.wait) await page.waitForSelector(args.wait, { state: 'visible' });
  await page.evaluate(() => document.fonts && document.fonts.ready); // custom fonts (e.g. Estedad) must be loaded
  await page.waitForTimeout(150);

  // masks are painted on BOTH images (same rect), so masked areas never count as differences
  const maskSelectors = typeof args.mask === 'string' ? args.mask.split(',').map(s => s.trim()).filter(Boolean) : [];
  const maskRects = [];
  for (const sel of maskSelectors) {
    for (const loc of await page.locator(sel).all()) {
      const b = await loc.boundingBox().catch(() => null);
      if (b) maskRects.push({ x: b.x * scale, y: b.y * scale, w: b.width * scale, h: b.height * scale });
    }
  }
  const actualBuf = await page.screenshot({ fullPage, animations: 'disabled', caret: 'hide' });
  const pageHeight = await page.evaluate(() => document.documentElement.scrollHeight);
  writeFileSync(join(outDir, 'actual.png'), actualBuf);

  // ---------- compare inside the browser with <canvas> ----------
  const cmp = await ctx.newPage();
  const result = await cmp.evaluate(async ({ refB64, actB64, threshold, maskRects }) => {
    const load = src => new Promise((ok, err) => { const i = new Image(); i.onload = () => ok(i); i.onerror = err; i.src = src; });
    const [ref, act] = await Promise.all([load('data:image/png;base64,' + refB64), load('data:image/png;base64,' + actB64)]);
    const W = ref.width, H = ref.height;
    const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };

    const rc = canvas(W, H), rx = rc.getContext('2d'); rx.drawImage(ref, 0, 0);
    const ac = canvas(W, H), ax = ac.getContext('2d'); ax.fillStyle = '#ffffff'; ax.fillRect(0, 0, W, H); ax.drawImage(act, 0, 0);
    for (const m of maskRects) {
      for (const cx of [rx, ax]) { cx.fillStyle = '#FF00FF'; cx.fillRect(m.x, m.y, m.w, m.h); }
    }
    const r = rx.getImageData(0, 0, W, H).data;
    const a = ax.getImageData(0, 0, W, H).data;

    const dc = canvas(W, H), dx = dc.getContext('2d'), out = dx.createImageData(W, H), o = out.data;
    const BANDS = 12, bandH = Math.ceil(H / BANDS), bandDiff = new Array(BANDS).fill(0);
    let diff = 0;
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        const i = (y * W + x) * 4;
        const d = Math.max(Math.abs(r[i] - a[i]), Math.abs(r[i + 1] - a[i + 1]), Math.abs(r[i + 2] - a[i + 2]));
        if (d > threshold) {
          diff++; bandDiff[Math.floor(y / bandH)]++;
          o[i] = 255; o[i + 1] = 0; o[i + 2] = 0; o[i + 3] = 255;
        } else {
          const g = 0.299 * r[i] + 0.587 * r[i + 1] + 0.114 * r[i + 2];
          const v = 255 - (255 - g) * 0.15; // faded copy of the design
          o[i] = o[i + 1] = o[i + 2] = v; o[i + 3] = 255;
        }
      }
    }
    dx.putImageData(out, 0, 0);

    // side by side: design | actual (uncropped) | diff
    const gap = 16, label = 28, aH = act.height;
    const sc = canvas(W * 3 + gap * 2, Math.max(H, aH) + label), sx = sc.getContext('2d');
    sx.fillStyle = '#e5e5e5'; sx.fillRect(0, 0, sc.width, sc.height);
    sx.fillStyle = '#111'; sx.font = 'bold 16px sans-serif';
    sx.fillText('DESIGN', 8, 20); sx.fillText('ACTUAL', W + gap + 8, 20); sx.fillText('DIFF (red = different)', 2 * (W + gap) + 8, 20);
    sx.drawImage(rc, 0, label); sx.drawImage(act, W + gap, label); sx.drawImage(dc, 2 * (W + gap), label);

    const bands = bandDiff.map((n, k) => ({
      fromPx: k * bandH, toPx: Math.min(H, (k + 1) * bandH),
      mismatchPct: +(100 * n / (W * Math.min(bandH, H - k * bandH))).toFixed(2),
    }));
    return {
      total: W * H, diff,
      diffPng: dc.toDataURL('image/png').split(',')[1],
      comparePng: sc.toDataURL('image/png').split(',')[1],
      actualSize: { width: act.width, height: act.height },
      bands,
    };
  }, { refB64: refBuf.toString('base64'), actB64: actualBuf.toString('base64'), threshold, maskRects });

  writeFileSync(join(outDir, 'diff.png'), Buffer.from(result.diffPng, 'base64'));
  writeFileSync(join(outDir, 'compare.png'), Buffer.from(result.comparePng, 'base64'));

  const mismatchPct = +(100 * result.diff / result.total).toFixed(2);
  const worst = [...result.bands].sort((x, y) => y.mismatchPct - x.mismatchPct).slice(0, 3)
    .filter(b => b.mismatchPct > 0)
    .map(b => ({ ...b, cssFrom: Math.round(b.fromPx / scale), cssTo: Math.round(b.toPx / scale) }));
  const report = {
    url: args.url,
    ref: args.ref,
    scale,
    theme,
    viewport,
    fullPage,
    masked: maskRects.length,
    mismatchPct,
    size: {
      design: { width: refW, height: refH },
      actual: result.actualSize,
      pageScrollHeightCss: pageHeight,
      heightDeltaPx: result.actualSize.height - refH,
    },
    worstBands: worst,
    files: {
      compare: join(outDir, 'compare.png'),
      diff: join(outDir, 'diff.png'),
      actual: join(outDir, 'actual.png'),
    },
    hint: mismatchPct < 1.5 && (worst[0]?.mismatchPct ?? 0) < 5 && Math.abs(result.actualSize.height - refH) <= 8 * scale
      ? 'Close match. Remaining red is likely font anti-aliasing; check compare.png for real issues only.'
      : 'Open compare.png. Doubled red outlines = offset (spacing/padding); solid red blocks = color; size delta = missing/extra content. Fix the worst bands first, then re-run.',
  };
  writeFileSync(join(outDir, 'report.json'), JSON.stringify(report, null, 2));

  console.log(`[${theme}] mismatch: ${mismatchPct}%   design ${refW}x${refH}  actual ${result.actualSize.width}x${result.actualSize.height}  (height Δ ${report.size.heightDeltaPx}px)`);
  for (const b of worst) console.log(`  worst band: y ${b.cssFrom}-${b.cssTo}px (css) → ${b.mismatchPct}% different`);
  console.log(`  look at: ${report.files.compare}`);
} finally {
  await browser.close();
}
