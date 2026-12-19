// Usage: node studio/shot.mjs games/<slug> [--desktop] [outDir]
// Saves 3 small screenshots (title, ~3s in, ~8s in) and prints console errors.
// Default is a portrait Android-sized phone with touch; --desktop uses 960x600.
// If games/<slug>/playtest/midgame.mjs exists (exports `key` and `save()` -> localStorage string),
// a second pass loads that save and adds 4-midgame.png (~3s in) and 5-tap.png (~0.3s after a tap).
// If it also exports `extra(page, shot)`, that runs last and saves more frames (e.g. 6-fold, 7-region).
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
import path from 'node:path';
import fs from 'node:fs';
import { start } from './serve.mjs';
const args = process.argv.slice(2);
const desktop = args.includes('--desktop');
const [target, outArg] = args.filter(a => a !== '--desktop');
const dir = path.resolve(target);
const out = outArg || path.join(dir, desktop ? '.shots/desktop' : '.shots');
const W = desktop ? 960 : 412, H = desktop ? 600 : 915;
fs.mkdirSync(out, { recursive: true });
const server = await start(dir);
const url = `http://localhost:${server.address().port}/`;
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage(desktop
  ? { viewport: { width: W, height: H } }
  : { viewport: { width: W, height: H }, hasTouch: true, isMobile: true });
const tap = (x, y) => desktop ? page.mouse.click(x, y) : page.touchscreen.tap(x, y);
const errors = [];
page.on('pageerror', e => errors.push(e.message));
page.on('console', m => m.type() === 'error' && errors.push(m.text()));
await page.goto(url);
await page.waitForTimeout(2000); // WebGL scenes need a moment to load assets
await page.screenshot({ path: path.join(out, '1-title.png') });
await tap(W / 2, H / 2); await page.keyboard.press('Space');
await page.waitForTimeout(3000);
await page.screenshot({ path: path.join(out, '2-early.png') });
for (const [fx, fy] of [[0.3, 0.4], [0.7, 0.6], [0.5, 0.8]]) { await tap(W * fx, H * fy); await page.waitForTimeout(400); }
for (const k of ['ArrowLeft','ArrowRight','ArrowUp','Space']) { await page.keyboard.press(k); await page.waitForTimeout(200); }
await page.waitForTimeout(5000);
await page.screenshot({ path: path.join(out, '3-mid.png') });
const fixture = path.join(dir, 'playtest', 'midgame.mjs');
if (fs.existsSync(fixture)) {
  const { key, save, extra } = await import(fixture);
  // Set before the page's scripts run: the game saves its own state on unload.
  await page.addInitScript(([k, v]) => localStorage.setItem(k, v), [key, save()]);
  await page.reload();
  await page.waitForTimeout(2000);
  await tap(W / 2, H / 2); await page.keyboard.press('Space');
  await page.waitForTimeout(3000);
  await page.screenshot({ path: path.join(out, '4-midgame.png') });
  await tap(W * 0.5, H * 0.45); await page.waitForTimeout(300);
  await page.screenshot({ path: path.join(out, '5-tap.png') });
  if (extra) await extra(page, name => page.screenshot({ path: path.join(out, name + '.png') }));
}
await browser.close();
server.close();
console.log(errors.length ? 'ERRORS:\n' + errors.slice(0, 5).join('\n') : 'no console errors');
console.log('shots in ' + out);
