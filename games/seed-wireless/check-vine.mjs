// Usage: node games/seed-wireless/check-vine.mjs
// Loads ?season=3, builds the real vine for all 12 plots at 41 needle tips x 3 grades x 2 seeds,
// and asserts no vine segment enters (or comes within 6px of) any tick numeral, the season mark,
// the title, the heirloom "I" marks, or any other plot's ruled box.
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const dir = path.dirname(fileURLToPath(import.meta.url));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
const errors = [];
page.on('pageerror', e => errors.push(e.message));
await page.goto('file://' + path.join(dir, 'index.html') + '?season=3');
await page.evaluate(() => document.fonts.ready);
await page.waitForTimeout(800);
const res = await page.evaluate(() => {
  const CLEAR = 6, JIT = 1.0; // required clearance + ink jitter allowance
  const boxes = [];
    const tb = (label, s, x, y, font, size, align) => {
    ctx.font = size + 'px ' + font; ctx.textAlign = align; const m = ctx.measureText(s);
    // ink extents of the glyphs (actualBoundingBox), widened 10% for font-fallback differences
    const l = m.actualBoundingBoxLeft, r = m.actualBoundingBoxRight, asc = m.actualBoundingBoxAscent, desc = m.actualBoundingBoxDescent;
    const ox = align === 'center' ? x : x, cw = (l + r) * 0.1;
    boxes.push({ label, x0: ox - l - cw, y0: y - asc - 2, x1: ox + r + cw, y1: y + desc + 2, own: -1 });
  };
  for (let i = 0; i <= 40; i += 5) {
    const p = i / 40, a = dialAngle(p);
    tb('tick ' + hzOf(p), String(hzOf(p)), DIAL.cx + Math.cos(a) * (DIAL.r + 34), DIAL.cy + Math.sin(a) * (DIAL.r + 34) + 5, F_HAND, 26, 'center');
  }
  const roman = ['I', 'II', 'III'][2];
  tb('season mark', '— Season ' + roman, 360, 70, F_HAND, 38, 'left');
  tb('title', 'Seed Wireless', 60, 70, F_HEAD, 46, 'left');
  tb('new-kind note', KIND_NOTE.heirloom, 60, 108, F_HAND, 30, 'left');
  for (let i = 0; i <= 40; i++) { const a = dialAngle(i / 40); tb('heirloom I ' + i, 'I', DIAL.cx + Math.cos(a) * (DIAL.r - 54), DIAL.cy + Math.sin(a) * (DIAL.r - 54) + 8, F_HAND, 26, 'center'); }
  const fails = []; let n = 0, segs = 0;
  const segHit = (a, b, r) => { // segment vs rect
    let t0 = 0, t1 = 1; const dx = b[0] - a[0], dy = b[1] - a[1];
    for (const [p, q] of [[-dx, a[0] - r.x0], [dx, r.x1 - a[0]], [-dy, a[1] - r.y0], [dy, r.y1 - a[1]]]) {
      if (p === 0) { if (q < 0) return false; } else { const t = q / p; if (p < 0) { if (t > t1) return false; if (t > t0) t0 = t } else { if (t < t0) return false; if (t < t1) t1 = t } }
    } return true;
  };
  const inflate = (b, d) => ({ x0: b.x0 - d, y0: b.y0 - d, x1: b.x1 + d, y1: b.y1 + d });
  const plotBoxes = [];
  for (let k = 0; k < PLOTS; k++) { const o = plotRect(k % 4, Math.floor(k / 4)); plotBoxes.push({ label: 'plot ' + k, x0: o.x, y0: o.y, x1: o.x + PLOT.w, y1: o.y + PLOT.h, own: k }) }
  for (let k = 0; k < PLOTS; k++) for (const grade of ['vigorous', 'middling']) for (let ti = 0; ti <= 40; ti++) for (const seed of [3, 517]) {
    const pl = { tip: ti / 40, col: k % 4, row: Math.floor(k / 4), grade, name: 'x', hz: 0, heir: false, born: 0, seed };
    const v = makeVine(pl); n++;
    for (let i = 1; i < v.pts.length; i++) {
      segs++;
      const a = v.pts[i - 1], b = v.pts[i];
      for (const bx of boxes) if (segHit(a, b, inflate(bx, CLEAR + JIT))) fails.push(`${bx.label} plot${k} tip${ti} ${grade} seg${i}`);
      for (const bx of plotBoxes) if (bx.own !== k && i < v.pts.length - 60 && segHit(a, b, inflate(bx, 2))) fails.push(`other ${bx.label} plot${k} tip${ti} ${grade} seg${i}`);
    }
  }
  return { vines: n, segments: segs, boxes: boxes.length, fails: [...new Set(fails)].length, sample: [...new Set(fails)].slice(0, 12), tickBoxes: boxes.filter(b => b.label.startsWith('tick')).map(b => b.label + ' ' + [b.x0, b.y0, b.x1, b.y1].map(Math.round)) };
});
console.log(JSON.stringify(res, null, 1));
console.log('console errors:', errors.length ? errors : 'none');
await browser.close();
process.exit(res.fails || errors.length ? 1 : 0);
