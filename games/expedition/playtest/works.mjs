// Dev check: open the hall, view the member tabs, walk to the Works page, contribute with real taps, screenshot.
// Usage: node games/expedition/playtest/works.mjs [--desktop] [outDir]
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
import path from 'node:path'; import fs from 'node:fs';
import { start } from '../../../studio/serve.mjs';
import { key, save } from './midgame.mjs';
const desktop = process.argv.includes('--desktop'), W = desktop ? 960 : 412, H = desktop ? 600 : 915;
const out = process.argv.filter(a => !a.startsWith('--')).slice(2)[0] || path.resolve(import.meta.dirname, '../.shots/works'); fs.mkdirSync(out, { recursive: true });
const server = await start(path.resolve(import.meta.dirname, '..'));
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage(desktop ? { viewport: { width: W, height: H } } : { viewport: { width: W, height: H }, hasTouch: true, isMobile: true });
const errors = []; page.on('pageerror', e => errors.push(e.message)); page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
let s = JSON.parse(Buffer.from(save(), 'base64').toString()); delete s.startView;
await page.addInitScript(([k, v]) => localStorage.setItem(k, v), [key, Buffer.from(JSON.stringify(s)).toString('base64')]);
await page.goto(`http://localhost:${server.address().port}/`); await page.waitForTimeout(6000);
const shot = n => page.screenshot({ path: path.join(out, n + '.png') });
const tap = (x, y) => desktop ? page.mouse.click(x, y) : page.touchscreen.tap(x, y);
await page.evaluate(() => window.__game.startFold()); await page.waitForTimeout(8000);
// a pan drag in the middle of the region must NOT open the hall
const drag = async (x0, y0, x1, y1) => { await page.mouse.move(x0, y0); await page.mouse.down(); await page.mouse.move((x0 + x1) / 2, (y0 + y1) / 2, { steps: 4 }); await page.mouse.move(x1, y1, { steps: 4 }); await page.mouse.up(); };
if (desktop) { await drag(W * .7, H / 2, W * .2, H / 2); await page.waitForTimeout(600); console.log('mid-screen drag opened hall:', await page.evaluate(() => window.__game.hallU > 0)); }
await page.evaluate(() => { const g = window.__game; g.state.stock.timber = 90; g.state.stock.stone = 90; g.openHall(); });
await page.waitForTimeout(2600); await shot('1-members');
await page.evaluate(() => window.__game.setPage(1)); await page.waitForTimeout(1800); await shot('2-works');
console.log('works tap at span band');
const pos = await page.evaluate(() => { const g = window.__game, V = g.camera.position.constructor; const r = []; for (const z of [-3.6, 1.5, 6.6]) { const v = g.hall.group.localToWorld(new V(14 - 3.3, .8, z)).project(g.camera); r.push([(v.x + 1) / 2 * innerWidth, (1 - v.y) / 2 * innerHeight]); } return r; });
console.log(JSON.stringify(pos));
for (let i = 0; i < 3; i++) { await tap(...pos[0]); await page.waitForTimeout(300); }
await tap(...pos[1]); await page.waitForTimeout(1400); await shot('3-given');
await page.evaluate(() => { const g = window.__game; g.state.stock.timber = 400; g.state.stock.stone = 400; g.state.refinery.goods = 20; for (let i = 0; i < 30; i++) for (const k of ['span', 'lighthouse', 'observatory']) { for (const c of ['timber', 'stone', 'goods']) g.act({ type: 'contribute', kind: k, cargo: c }); } });
await page.waitForTimeout(3500); await shot('4-grown');
console.log(await page.evaluate(() => JSON.stringify(window.__game.state.syndicate.works.map(w => [w.kind, w.stage, w.given]))));
await page.evaluate(() => window.__game.setPage(0)); await page.waitForTimeout(3500);
const tabs = await page.evaluate(() => { const g = window.__game, V = g.camera.position.constructor; return [-1.1].map(x => { const v = g.hall.group.localToWorld(new V(x, .8, 10.55)).project(g.camera); return [(v.x + 1) / 2 * innerWidth, (1 - v.y) / 2 * innerHeight]; }); });
console.log('tab px', JSON.stringify(tabs), await page.evaluate(() => window.__game.hallU + ' ' + window.__game.hallPage)); await page.evaluate(() => { const g = window.__game, t = g.clock; g.hall.addNote('ASH GAVE 10 TIMBER TO THE SPAN', t); g.hall.addNote('WREN SENT 20 TIMBER', t); g.hall.addNote('BRAM RAISED THE HALL', t); g.hall.say('GAVE 10 TIMBER TO THE SPAN', t); }); await page.waitForTimeout(1200); await shot('6-notes'); await tap(...tabs[0]); await page.waitForTimeout(2200); await shot('5-ash'); console.log('sel', await page.evaluate(() => window.__game.hall.sel));
await browser.close(); server.close(); console.log(errors.length ? 'ERRORS:\n' + errors.slice(0, 6).join('\n') : 'no console errors'); console.log('shots in ' + out);
