// P9 M4 guidance playtest: node playtest/guide.mjs [outDir] [--desktop]
// Frames: fresh start (chalk + pennant), a first-tap hint signboard, the book open on chapter I, a seal breaking, a mid-game save (chapter II).
// Software rendering is slow, so every step waits on the game's own clock/animation state instead of fixed sleeps.
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { start } from '../../../studio/serve.mjs';
const here = path.dirname(fileURLToPath(import.meta.url)), game = path.resolve(here, '..');
const args = process.argv.slice(2), desktop = args.includes('--desktop'), out = path.resolve(args.find(a => !a.startsWith('--')) || path.join(game, '.shots', desktop ? 'guide-desktop' : 'guide'));
fs.mkdirSync(out, { recursive: true });
const W = desktop ? 960 : 412, H = desktop ? 600 : 915;
const server = await start(game), url = `http://localhost:${server.address().port}/`;
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage(desktop ? { viewport: { width: W, height: H } } : { viewport: { width: W, height: H }, hasTouch: true, isMobile: true });
const errors = []; page.on('pageerror', e => errors.push(e.message)); page.on('console', m => m.type() === 'error' && errors.push(m.text()));
const tap = (x, y) => desktop ? page.mouse.click(x, y) : page.touchscreen.tap(x, y);
const shot = n => page.screenshot({ path: path.join(out, n + '.png') });
const until = (fn, arg, ms = 90000) => page.waitForFunction(fn, arg, { timeout: ms, polling: 250 });
const G = f => page.evaluate(f);
await page.goto(url);
await until(() => window.__game && window.__game.clock > 7.5);
await until(() => window.__game.guideV.B.a >= .999); await shot('g1-fresh'); // M4b: the book opens itself once on a fresh save
await tap(W / 2, H * .9); await until(() => window.__game.guideV.B.a <= .001); await until(t => window.__game.clock > t + 1.5, await G(() => window.__game.clock)); await shot('g1b-chalk');
// first-tap hint: tap an empty hex
const hx = await G(() => { const g = window.__game, s = g.state, h = s.hexes.filter(x => x.terrain === 'meadow' && !x.building).pop(), p = g.world.hexPos(h.q, h.r), v = new g.camera.position.constructor(p.x, .3, p.z).project(g.camera); return { x: (v.x + 1) / 2 * g.VW(), y: (1 - v.y) / 2 * g.VH() }; });
const t0 = await G(() => window.__game.clock); await tap(hx.x, hx.y);
await until(t => window.__game.guideV.hintOn() && window.__game.clock > t + 1.2, t0); await shot('g2-hint');
// the book: tap the lectern
await until(t => window.__game.clock > t + 4.5, await G(() => window.__game.clock));
const lc = await G(() => window.__game.guideV.lectScreen()); await tap(lc.x, lc.y);
await until(() => window.__game.guideV.B.a >= .999); await shot('g3-book');
// a seal breaking: three hands to work while the book is open
await G(() => { const g = window.__game, m = g.state.hexes.find(h => h.terrain === 'meadow'); for (let i = 0; i < 3; i++) g.act({ type: 'assign', id: i, q: m.q, r: m.r }); });
await until(() => { const a = window.__game.guideV.B.anim; return a && a.t > .8; }); await shot('g4-break');
await until(() => !window.__game.guideV.B.anim && window.__game.state.guide.seen.includes('hands'));
console.log('guide', await G(() => JSON.stringify(window.__game.state.guide)));
// mid-game save, made the way an old save would be: chapter I played, no guide block yet (version 28), so the migration breaks the met seals silently
const { save, key } = await import('./midgame.mjs'), { deserialize, serialize } = await import('../src/state.js');
const old = deserialize(save()); delete old.startView; delete old.guide; old.version = 28; old.hexes.filter(h => h.terrain === 'meadow').slice(0, 3).forEach((h, i) => { old.villagers[i].target = { q: h.q, r: h.r }; });
const oldStr = serialize(old);
await page.addInitScript(([k, v]) => { if (!window.__seeded) { window.__seeded = 1; localStorage.setItem(k, v); } }, [key, oldStr]);
await page.evaluate(([k, v]) => localStorage.setItem(k, v), [key, oldStr]);
await page.reload(); await until(() => window.__game && window.__game.clock > 7.5);
console.log('mid', await G(() => JSON.stringify(window.__game.state.guide.broken)));
await shot('g5-mid-world');
const lc2 = await G(() => window.__game.guideV.lectScreen()); await tap(lc2.x, lc2.y);
await until(() => window.__game.guideV.B.a >= .999); await shot('g5-mid-book');
console.log('PERF calls', await G(() => window.__game.world.renderer.info.render.calls), 'errors', JSON.stringify(errors));
await browser.close(); server.close();
process.exit(errors.length ? 1 : 0);
