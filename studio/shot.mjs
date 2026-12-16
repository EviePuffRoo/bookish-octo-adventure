// Usage: node studio/shot.mjs games/<slug> [outDir]
// Saves 5 screenshots (title, ~3s in, mid-hold, ~8s in, then a reload at
// ?season=3 after several hold/release locks) and prints console errors.
// Games without a ?season switch just show a later moment of a fresh run.
// Then 5-feel-strip.png: 24 fake-clock frames of one hold/release (6x4 sheet), and\n// 5-feel-trace.json: the needle position every 16ms, with a one-line summary printed.
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
import path from 'node:path';
import fs from 'node:fs';
const dir = path.resolve(process.argv[2]);
const out = process.argv[3] || path.join(dir, '.shots');
fs.mkdirSync(out, { recursive: true });
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 960, height: 600 } });
const errors = [];
page.on('pageerror', e => errors.push(e.message));
page.on('console', m => m.type() === 'error' && errors.push(m.text()));
await page.goto('file://' + path.join(dir, 'index.html'));
await page.waitForTimeout(800);
await page.screenshot({ path: path.join(out, '1-title.png') });
await page.mouse.click(480, 300); await page.keyboard.press('Space');
await page.waitForTimeout(3000);
await page.screenshot({ path: path.join(out, '2-early.png') });
// Hold-to-act games: capture mid-hold, then release.
await page.keyboard.down('Space'); await page.waitForTimeout(900);
await page.screenshot({ path: path.join(out, '2b-hold.png') });
await page.keyboard.up('Space'); await page.waitForTimeout(600);
for (const k of ['ArrowLeft','ArrowRight','ArrowUp','Space']) { await page.keyboard.press(k); await page.waitForTimeout(400); }
await page.waitForTimeout(5000);
await page.screenshot({ path: path.join(out, '3-mid.png') });
// Later-season pass: reload at ?season=3 and lock several times.
await page.goto('file://' + path.join(dir, 'index.html') + '?season=3');
await page.waitForTimeout(800);
await page.mouse.click(480, 300);
for (const ms of [700, 1100, 500, 1400, 900, 1200]) {
  await page.keyboard.down('Space'); await page.waitForTimeout(ms);
  await page.keyboard.up('Space'); await page.waitForTimeout(2600);
}
await page.screenshot({ path: path.join(out, '4-season3.png') });
// Feel filmstrip: a fresh run on a fake clock, so motion is caught mid-flight
// (dip, sweep, lock, spring, settle, sprout). One 6x4 contact sheet.
// Run twice: once for screenshots, once for the trace alone, because screenshots skew
// the fake clock's frame timing and would distort the trace.
async function strip(withShots) {
  const fp = await browser.newPage({ viewport: { width: 960, height: 600 } });
  fp.on('pageerror', e => errors.push(e.message));
  await fp.clock.install();
  await fp.goto('file://' + path.join(dir, 'index.html'));
  // Games that load modules from a CDN are not ready yet when the fake clock starts: wait (real time) for G.
  await fp.waitForFunction(() => typeof G !== 'undefined', null, { timeout: 8000 }).catch(() => {});
  await fp.clock.runFor(800);
  await fp.mouse.click(480, 300); await fp.clock.runFor(2500);
  const frames = [];
  const snap = async label => withShots && frames.push({ label, b64: (await fp.screenshot()).toString('base64') });
  // Needle trace: every 16ms step logs the drawn needle (needlePos() if the game has it, else G.pos).
  const probe = () => fp.evaluate(() => { try { return { pos: G.pos, target: G.target, state: G.state,
    needle: typeof needlePos === 'function' ? needlePos() : G.pos }; } catch { return null; } });
  const trace = []; let clockMs = 0, phase = 'hold';
  const step = async ms => { for (let d = 0; d < ms; d += 16) { await fp.clock.runFor(16); clockMs += 16;
    const s = await probe(); if (s) trace.push({ t: clockMs, phase, ...s }); } };
  // Hold: dense frames through the dip.
  const holdKey = await fp.evaluate(() => window.FEEL_KEY || 'Space');   // games whose action key is not Space can set window.FEEL_KEY
  await fp.keyboard.down(holdKey);
  let at = 0;
  for (const ms of [16, 48, 80, 112, 144]) { await step(ms - at); at = ms; await snap('hold +' + ms + 'ms'); }
  // Sweep: release on target (if G.pos/G.target exist) so a sprout shows; else hold 700ms.
  let midDone = false;
  for (let t = 0; t < 4000; t += 16) {
    await step(16);
    const s = trace.at(-1);
    if (!s) { if (t >= 560) break; continue; }
    if (!midDone && s.pos >= s.target / 2) { await snap('mid-sweep'); midDone = true; }
    if (s.pos >= s.target) break;
  }
  if (!midDone) await snap('mid-sweep');
  await fp.keyboard.up(holdKey); phase = 'release';
  // Release: a frame every 100ms through lock, spring and settle, then the sprout.
  at = 0;
  for (const ms of [100,200,300,400,500,600,700,800,900,1000,1100,1200,1300,1400,1600,2200,3200]) {
    await step(ms - at); at = ms; await snap('release +' + ms + 'ms');
  }
  await fp.close();
  return { frames, trace };
}
const { frames } = await strip(true);
const { trace } = await strip(false);
fs.writeFileSync(path.join(out, '5-feel-trace.json'), JSON.stringify(trace));
if (trace.length) {
  const r = a => a.length ? [Math.min(...a), Math.max(...a)].map(v => v.toFixed(3)).join('..') : 'n/a';
  const dip = trace.filter(x => x.phase === 'hold' && x.needle < 0);
  const rel = trace.filter(x => x.phase === 'release'), moving = rel.filter(x => x.state === 'locked');
  const end = moving.at(-1), settle = end ? (moving.findLast(x => Math.abs(x.needle - end.needle) > 0.002)?.t ?? rel[0].t) - rel[0].t + 16 : 0;
  console.log(`needle trace (16ms steps; 0=dial min, 1=max): dip below 0 for ${dip.length * 16}ms, depth ${r(dip.map(x => x.needle))}; ` +
    `after release ${r(moving.map(x => x.needle))}, settled ~${settle}ms after release. Full trace: 5-feel-trace.json`);
}
const sheet = '<body style="margin:0;display:grid;grid-template-columns:repeat(6,320px);background:#222">' +
  frames.map(f => `<figure style="margin:0;position:relative"><img src="data:image/png;base64,${f.b64}" width="320" height="200" style="display:block">` +
    `<figcaption style="position:absolute;left:0;top:0;background:#000;color:#fff;font:12px monospace;padding:1px 4px">${f.label}</figcaption></figure>`).join('') + '</body>';
const sp = await browser.newPage({ viewport: { width: 1920, height: 200 * Math.ceil(frames.length / 6) } });
await sp.setContent(sheet);
await sp.screenshot({ path: path.join(out, '5-feel-strip.png') });
await browser.close();
console.log(errors.length ? 'ERRORS:\n' + errors.slice(0, 5).join('\n') : 'no console errors');
console.log('shots in ' + out);
