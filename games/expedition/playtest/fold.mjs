// Dev check: load the mature mid-game save, fold, and screenshot the transition and region.
// Usage: node games/expedition/playtest/fold.mjs [--desktop] [outDir]
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
import path from 'node:path'; import fs from 'node:fs';
import { start } from '../../../studio/serve.mjs';
import { key, save } from './midgame.mjs';
const desktop = process.argv.includes('--desktop'), W = desktop ? 960 : 412, H = desktop ? 600 : 915;
const out = process.argv.filter(a => !a.startsWith('--')).slice(2)[0] || path.resolve(import.meta.dirname, '../.shots/fold'); fs.mkdirSync(out, { recursive: true });
const server = await start(path.resolve(import.meta.dirname, '..'));
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage(desktop ? { viewport: { width: W, height: H } } : { viewport: { width: W, height: H }, hasTouch: true, isMobile: true });
const errors = []; page.on('pageerror', e => errors.push(e.message)); page.on('console', m => m.type() === 'error' && errors.push(m.text()));
let s = JSON.parse(Buffer.from(save(), 'base64').toString()); delete s.startView; const str = Buffer.from(JSON.stringify(s)).toString('base64');
await page.addInitScript(([k, v]) => localStorage.setItem(k, v), [key, str]);
await page.goto(`http://localhost:${server.address().port}/`); await page.waitForTimeout(7500);
const shot = n => page.screenshot({ path: path.join(out, n + '.png') });
await shot('1-tile'); await page.evaluate(() => window.__game.startFold());
for (const [n, ms] of [['2-fold-a', 600], ['3-fold-b', 900], ['4-fold-c', 1200], ['5-region', 2500]]) { await page.waitForTimeout(ms); await shot(n); }
console.log('foldP', await page.evaluate(() => window.__game.foldP), 'scale', await page.evaluate(() => window.__game.state.scale));
await page.evaluate(() => window.__game.endFold()); await page.waitForTimeout(2600); await shot('6-back');
console.log('after unfold scale', await page.evaluate(() => window.__game.state.scale));
await browser.close(); server.close(); console.log(errors.length ? 'ERRORS:\n' + errors.slice(0, 6).join('\n') : 'no console errors'); console.log('shots in ' + out);
