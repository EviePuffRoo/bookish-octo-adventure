// Dev check: load the mature mid-game save, fold, walk to the hall, import a friend's ledger code, screenshot the hall and ledger.
// Usage: node games/expedition/playtest/friend.mjs [--desktop] [outDir]
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
import path from 'node:path'; import fs from 'node:fs';
import { start } from '../../../studio/serve.mjs';
import { key, save } from './midgame.mjs';
const desktop = process.argv.includes('--desktop'), W = desktop ? 960 : 412, H = desktop ? 600 : 915;
const out = process.argv.filter(a => !a.startsWith('--')).slice(2)[0] || path.resolve(import.meta.dirname, '../.shots/hall'); fs.mkdirSync(out, { recursive: true });
const server = await start(path.resolve(import.meta.dirname, '..'));
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage(desktop ? { viewport: { width: W, height: H } } : { viewport: { width: W, height: H }, hasTouch: true, isMobile: true });
const errors = []; page.on('pageerror', e => errors.push(e.message)); page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); if (m.text().startsWith('DBG')) console.log(m.text()); });
let s = JSON.parse(Buffer.from(save(), 'base64').toString()); delete s.startView; const str = Buffer.from(JSON.stringify(s)).toString('base64');
await page.addInitScript(([k, v]) => localStorage.setItem(k, v), [key, str]);
await page.goto(`http://localhost:${server.address().port}/`); await page.waitForTimeout(7000);
const shot = n => page.screenshot({ path: path.join(out, n + '.png') }); 
await page.evaluate(() => window.__game.startFold()); await page.waitForTimeout(3000);
const code = await page.evaluate(() => { const g = window.__game; return btoa(unescape(encodeURIComponent(JSON.stringify(g.state)))); });
await page.evaluate(c => { const g = window.__game; g.act({ type: 'friend', code: c }); }, code); await page.waitForTimeout(800);
console.log('members', await page.evaluate(() => window.__game.state.syndicate.members.map(m => m.name + ':' + JSON.stringify(m.traits)).join(' | ')));
const sw = async (x0, x1) => { const c = await page.context().newCDPSession(page); const p = (x, type) => c.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y: H / 2 }] }); await p(x0, 'touchStart'); for (let i = 1; i <= 6; i++) { await p(x0 + (x1 - x0) * i / 6, 'touchMove'); await page.waitForTimeout(30); } await p(x1, 'touchEnd'); };
if (!desktop) { await sw(W * .95, W * .2); await page.waitForTimeout(3000); await page.evaluate(() => window.__game.hall.setSel(4)); await page.waitForTimeout(1500); await shot('2-hall-friend'); }
await browser.close(); server.close(); console.log(errors.length ? 'ERRORS:\n' + errors.slice(0, 6).join('\n') : 'no console errors'); console.log('shots in ' + out);
