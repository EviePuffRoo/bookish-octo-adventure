// P9 M1 touch-accuracy check. Phone viewport with a real touchscreen: canvas rect == renderer size == camera aspect,
// including after a viewport-height change that mimics the Android URL bar hiding/showing, and real taps at the
// projected screen position of hit targets (stance stone, HOME arrow, sundial, culture plinth) must select them.
// Usage: node games/expedition/playtest/touch.mjs
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
import path from 'node:path';
import { start } from '../../../studio/serve.mjs';
import { key, save } from './midgame.mjs';
const W = 412, H1 = 915, H2 = 790; // 790 ~ URL bar showing
const server = await start(path.resolve(import.meta.dirname, '..'));
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: W, height: H1 }, hasTouch: true, isMobile: true });
const errors = []; page.on('pageerror', e => errors.push(e.message)); page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
await page.addInitScript(([k, v]) => localStorage.setItem(k, v), [key, save()]);
await page.goto(`http://localhost:${server.address().port}/`); await page.waitForTimeout(2500);
await page.touchscreen.tap(W / 2, H1 / 2); await page.waitForTimeout(3500);
let fails = 0; const ok = (name, c, info = '') => { if (!c) fails++; console.log((c ? 'PASS ' : 'FAIL ') + name + (info ? '  ' + info : '')); };
const metrics = () => page.evaluate(() => { const g = window.__game, c = document.getElementById('c'), r = c.getBoundingClientRect(), rs = { w: 0, h: 0, set(w, h) { this.w = w; this.h = h; } }; g.world.renderer.getSize(rs);
  const pr = g.world.renderer.getPixelRatio(); return { rect: [r.left, r.top, r.width, r.height], inner: [innerWidth, innerHeight], size: [rs.w, rs.h], buf: [c.width, c.height], pr, aspect: g.camera.aspect }; });
const checkMetrics = async label => { const m = await metrics(), [l, t, w, h] = m.rect;
  ok(label + ': canvas fills the visible viewport', l === 0 && t === 0 && Math.abs(w - m.inner[0]) < .5 && Math.abs(h - m.inner[1]) < .5, JSON.stringify({ rect: m.rect, inner: m.inner }));
  ok(label + ': renderer size == canvas rect', Math.abs(m.size[0] - w) < .5 && Math.abs(m.size[1] - h) < .5 && m.buf[0] === Math.round(w * m.pr) && m.buf[1] === Math.round(h * m.pr), JSON.stringify({ size: m.size, buf: m.buf, pr: m.pr }));
  ok(label + ': camera aspect == rect aspect', Math.abs(m.aspect - w / h) < 1e-4, m.aspect.toFixed(4) + ' vs ' + (w / h).toFixed(4)); };
// project a world point to page coordinates through the real canvas rect
const screenOf = (expr) => page.evaluate(expr => { const g = window.__game, V = g.camera.position.constructor, r = document.getElementById('c').getBoundingClientRect(); g.camera.updateMatrixWorld();
  const p = (new Function('g', 'V', 'return ' + expr))(g, V).clone().project(g.camera); return { x: r.left + (p.x + 1) / 2 * r.width, y: r.top + (1 - p.y) / 2 * r.height }; }, expr);
const tapAt = async (pt, wait = 450) => { await page.touchscreen.tap(pt.x, pt.y); await page.waitForTimeout(wait); };
const st = () => page.evaluate(() => { const g = window.__game; return { visit: g.visitNow, prev: g.stancePreview, paused: g.state.paused }; });
async function checks(label) {
  await checkMetrics(label);
  let s = await st();
  if (s.visit) {
    await page.evaluate(() => { for (const c of window.__game.state.cultures) c.reform = null; }); // a running Reform would answer the tap with a toast instead
    await tapAt(await screenOf("g.world.stoneHits()[0].getWorldPosition(new V())")); s = await st(); ok(label + ': tap on stance stone turns it', !!s.prev, JSON.stringify(s.prev));
    await page.waitForTimeout(2200); // let the preview rest and the Reform begin
    await tapAt(await screenOf("g.world.arrowHit.getWorldPosition(new V())"), 2600); s = await st(); ok(label + ': tap on HOME arrow leaves the visit', !s.visit, String(s.visit));
  }
  const p0 = (await st()).paused;
  await tapAt(await screenOf("g.pts.SUNDIAL_POS")); s = await st(); ok(label + ': tap on the sundial (drum/seal row) toggles rest', s.paused !== p0);
  await tapAt(await screenOf("g.pts.SUNDIAL_POS")); s = await st(); ok(label + ': second tap toggles back', s.paused === p0);
  await tapAt(await screenOf("g.world.cultureMeshes[0].getWorldPosition(new V())"), 2800); s = await st(); ok(label + ': tap on a culture plinth opens its visit', !!s.visit, String(s.visit));
}
await checks('H=915');
await page.setViewportSize({ width: W, height: H2 }); await page.waitForTimeout(1200);
await checks('H=790 (URL bar shown)');
await page.setViewportSize({ width: W, height: H1 }); await page.waitForTimeout(1200);
await checks('H=915 again');
await browser.close(); server.close();
console.log(errors.length ? 'ERRORS:\n' + errors.slice(0, 5).join('\n') : 'no console errors'); console.log(fails ? fails + ' FAILED' : 'all touch checks passed'); process.exit(fails || errors.length ? 1 : 0);
