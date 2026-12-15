// Usage: node studio/shot.mjs games/<slug> [outDir]
// Saves 5 small screenshots (title, ~3s in, mid-hold, ~8s in, then a reload at
// ?season=3 after several hold/release locks) and prints console errors.
// Games without a ?season switch just show a later moment of a fresh run.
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
await browser.close();
console.log(errors.length ? 'ERRORS:\n' + errors.slice(0, 5).join('\n') : 'no console errors');
console.log('shots in ' + out);
