// Dev check: load the mature mid-game save, fold, walk to the hall, send a gift, screenshot the hall.
// Usage: node games/expedition/playtest/hall.mjs [--desktop] [outDir]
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
await page.evaluate(() => window.__game.startFold()); await page.waitForTimeout(3500); await shot('1-region');
// a real swipe, as a finger would
const sw = async (x0, x1) => { if (desktop) { await page.mouse.move(x0, H / 2); await page.mouse.down(); await page.mouse.move((x0 + x1) / 2, H / 2, { steps: 4 }); await page.mouse.move(x1, H / 2, { steps: 4 }); await page.mouse.up(); }
  else { const c = await page.context().newCDPSession(page); const p = (x, type) => c.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y: H / 2 }] }); await p(x0, 'touchStart'); for (let i = 1; i <= 6; i++) { await p(x0 + (x1 - x0) * i / 6, 'touchMove'); } await p(x1, 'touchEnd'); } };
await sw(W * .85, W * .15); await page.waitForTimeout(800); console.log('swipe hallU', await page.evaluate(() => window.__game.hallU)); await page.waitForTimeout(2200); await shot('2-hall');
console.log('hallU', await page.evaluate(() => window.__game.hallU));
await page.evaluate(() => { const g = window.__game; g.state.stock.timber = 40; g.state.stock.stone = 40; g.state.stock.grain = 40; });
await page.evaluate(() => { const g = window.__game, m = g.state.syndicate.members[0]; g.act({ type: 'gift', mid: m.id, cargo: 'timber' }); g.hall.say('CART SENT: 10 TIMBER', g.clock); g.hall.addNote(m.name + ' SENT 20 TIMBER', g.clock); });
await page.waitForTimeout(3500); await shot('3-gift');
await page.evaluate(() => window.__game.act({ type: 'tick', dt: 0.2 })); await page.waitForTimeout(500);
console.log('parcels', JSON.stringify(await page.evaluate(() => window.__game.state.syndicate.parcels)));
await page.waitForTimeout(9500); await shot('4-arrived');
console.log('member', JSON.stringify(await page.evaluate(() => { const m = window.__game.state.syndicate.members[0]; return { fav: m.favour, owe: m.owe, youGave: m.youGave, gaveYou: m.gaveYou, gt: m.gt, out: m.out }; })));
await sw(W * .15, W * .85); await page.waitForTimeout(2200); await shot('5-back');
console.log('hallU after', await page.evaluate(() => window.__game.hallU));
await browser.close(); server.close(); console.log(errors.length ? 'ERRORS:\n' + errors.slice(0, 6).join('\n') : 'no console errors'); console.log('shots in ' + out);
