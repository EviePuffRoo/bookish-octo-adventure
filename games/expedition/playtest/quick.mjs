// P9 M2 quick look: node playtest/quick.mjs [fresh|mid] [wait-ms] [js-to-run] -> .shots/q/<mode>.png + renderer stats
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
import path from 'node:path'; import fs from 'node:fs';
import { start } from '../../../studio/serve.mjs';
import { key, save } from './midgame.mjs';
const TOWN = `(() => { const g = window.__game; g.state.stock = { grain: 99, timber: 99, stone: 99 }; g.act({ type: 'upgrade' }); g.state.stock = { grain: 99, timber: 99, stone: 99 }; g.act({ type: 'upgrade' }); g.state.stock = { grain: 99, timber: 99, stone: 99 };
  for (const kind of ['farm', 'lumber', 'quarry', 'house', 'mill', 'farm', 'house', 'quarry', 'lumber']) { g.state.stock = { grain: 99, timber: 99, stone: 99 }; const h = g.state.hexes.find(h => g.act && h.terrain === ({ farm: 'meadow', lumber: 'forest', quarry: 'rock', house: 'plain', mill: 'plain' })[kind] && !h.building && Math.max(Math.abs(h.q), Math.abs(h.r), Math.abs(h.q + h.r)) <= 2 && (h.q || h.r)); if (h) g.act({ type: 'build', q: h.q, r: h.r, kind }); } })()`;
const mode0 = process.argv[2] || 'fresh', mode = mode0.replace('town', 'fresh'), wait = +(process.argv[3] || 5000), js = (mode0 === 'town' ? TOWN + ';' : '') + (process.argv[4] || ''), desktop = process.argv.includes('--desktop');
const out = path.resolve(import.meta.dirname, '../.shots/q'); fs.mkdirSync(out, { recursive: true });
const server = await start(path.resolve(import.meta.dirname, '..'));
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage(desktop ? { viewport: { width: 960, height: 600 } } : { viewport: { width: 412, height: 915 }, hasTouch: true, isMobile: true });
const errors = []; page.on('pageerror', e => errors.push(e.stack.slice(0, 500))); page.on('console', m => { if (m.type() === 'error' || m.type() === 'warning') errors.push(m.text()); });
if (mode !== 'fresh') await page.addInitScript(([k, v]) => localStorage.setItem(k, v), [key, save()]);
if (!process.env.NOERR) page.on('pageerror', e => console.log('PAGEERR', e.message));
await page.goto(`http://localhost:${server.address().port}/`); await page.waitForTimeout(wait);
if (process.env.REGION) { await page.touchscreen.tap(412 * .25, 915 * .88); await page.waitForTimeout(2500); for (let i = 0; i < 12; i++) { const ok = await page.evaluate(() => window.__game.startFold()); if (ok) break; await page.waitForTimeout(800); } await page.waitForTimeout(6000); }
if (js) { await page.evaluate(js).catch(e => console.log('js err', e.message)); await page.waitForTimeout(1500); }
await page.screenshot({ path: path.join(out, mode0 + (desktop ? '-d' : '') + '.png') });
console.log('errors', errors.filter(e => !/GPU stall/.test(e)).slice(0, 8));
console.log(JSON.stringify(await page.evaluate(() => { const i = window.__game.world.renderer.info; return { calls: i.render.calls, tris: i.render.triangles, geos: i.memory.geometries, tex: i.memory.textures }; })));
await browser.close(); server.close();
