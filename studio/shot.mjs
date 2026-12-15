// Usage: node studio/shot.mjs games/<slug> [outDir]
// Saves 5 screenshots (title, ~3s in, mid-hold, ~8s in, then a reload at
// ?season=3 after several hold/release locks) and prints console errors.
// Games without a ?season switch just show a later moment of a fresh run.
// Then 5-feel-strip.png: 8 fake-clock frames of one hold/release, to judge Feel.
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
// (dip, sweep, lock, spring, settle, sprout). One 4x2 contact sheet.
const fp = await browser.newPage({ viewport: { width: 960, height: 600 } });
fp.on('pageerror', e => errors.push(e.message));
await fp.clock.install();
await fp.goto('file://' + path.join(dir, 'index.html'));
await fp.clock.runFor(800);
await fp.mouse.click(480, 300); await fp.clock.runFor(2500);
const frames = [];
const snap = async label => frames.push({ label, b64: (await fp.screenshot()).toString('base64') });
// If the game exposes G.pos/G.target, release on target so a sprout shows; else hold 700ms.
const probe = () => fp.evaluate(() => { try { return { pos: G.pos, target: G.target }; } catch { return null; } });
await fp.keyboard.down('Space'); await fp.clock.runFor(60); await snap('hold +60ms (dip)');
let midDone = false;
for (let t = 0; t < 4000; t += 16) {
  await fp.clock.runFor(16);
  const s = await probe();
  if (!s) { if (t >= 700) break; continue; }
  if (!midDone && s.pos >= s.target / 2) { await snap('mid-sweep'); midDone = true; }
  if (s.pos >= s.target) break;
}
if (!midDone) await snap('mid-sweep');
await fp.keyboard.up('Space');
let at = 0;
for (const ms of [200, 600, 800, 1100, 1800, 3200]) {
  await fp.clock.runFor(ms - at); at = ms; await snap('release +' + ms + 'ms');
}
const sheet = '<body style="margin:0;display:grid;grid-template-columns:repeat(4,480px);background:#222">' +
  frames.map(f => `<figure style="margin:0;position:relative"><img src="data:image/png;base64,${f.b64}" width="480" height="300" style="display:block">` +
    `<figcaption style="position:absolute;left:0;top:0;background:#000;color:#fff;font:14px monospace;padding:2px 6px">${f.label}</figcaption></figure>`).join('') + '</body>';
const sp = await browser.newPage({ viewport: { width: 1920, height: 600 } });
await sp.setContent(sheet);
await sp.screenshot({ path: path.join(out, '5-feel-strip.png') });
await browser.close();
console.log(errors.length ? 'ERRORS:\n' + errors.slice(0, 5).join('\n') : 'no console errors');
console.log('shots in ' + out);
