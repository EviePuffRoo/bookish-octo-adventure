// P9 M1 text audit. Loads the mid-game save, replays the midgame.mjs frames and the hall pages, and for every frame
// lists each canvas-drawn text whose on-screen height is under FLOOR CSS px (412px-wide phone by default).
// How it measures: fillText/strokeText are wrapped to record each string's font size (x ctx scale) per canvas texture;
// then every visible Mesh/Sprite showing that texture is projected, and size_on_screen = font_px * (screen width of the object / canvas width).
// Usage: node games/expedition/playtest/audit.mjs [--desktop] [--only=name,name]
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
import path from 'node:path'; import fs from 'node:fs';
import { start } from '../../../studio/serve.mjs';
import { key, save, extra } from './midgame.mjs';
const desktop = process.argv.includes('--desktop'), W = desktop ? 960 : 412, H = desktop ? 600 : 915, FLOOR = 15.5;
const only = (process.argv.find(a => a.startsWith('--only=')) || '').slice(7).split(',').filter(Boolean);
const out = path.resolve(import.meta.dirname, '../.shots/audit'); fs.mkdirSync(out, { recursive: true });
const server = await start(path.resolve(import.meta.dirname, '..'));
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage(desktop ? { viewport: { width: W, height: H } } : { viewport: { width: W, height: H }, hasTouch: true, isMobile: true });
const errors = []; page.on('pageerror', e => errors.push(e.message)); page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
await page.addInitScript(() => {
  const P = CanvasRenderingContext2D.prototype, rec = (ctx, t, a) => { const c = ctx.canvas; if (!c || c.width < 2) return; const m = /(\d+(?:\.\d+)?)px/.exec(ctx.font); if (!m) return; const k = ctx.getTransform().a; (c.__txt = c.__txt || new Map()).set(String(t), +m[1] * k); };
  for (const f of ['fillText', 'strokeText']) { const o = P[f]; P[f] = function (t, ...a) { rec(this, t); return o.call(this, t, ...a); }; }
  const big = (ctx, w, h) => w >= ctx.canvas.width * .9 && h >= ctx.canvas.height * .9;
  const cr = P.clearRect; P.clearRect = function (x, y, w, h) { if (this.canvas.__txt && big(this, w, h)) this.canvas.__txt.clear(); return cr.call(this, x, y, w, h); };
  const fr = P.fillRect; P.fillRect = function (x, y, w, h) { if (this.canvas.__txt && big(this, w, h)) this.canvas.__txt.clear(); return fr.call(this, x, y, w, h); };
});
const s0 = JSON.parse(Buffer.from(save(), 'base64').toString()); 
await page.addInitScript(([k, v]) => localStorage.setItem(k, v), [key, save()]);
await page.goto(`http://localhost:${server.address().port}/`); await page.waitForTimeout(2500);
const tap = (x, y) => desktop ? page.mouse.click(x, y) : page.touchscreen.tap(x, y);
await tap(W / 2, H / 2); await page.waitForTimeout(3000);
const all = {};
async function audit(name) {
  const r = await page.evaluate((FLOOR) => {
    const g = window.__game, cam = g.camera, V = cam.position.constructor, scene = g.world.scene, cw = innerWidth, ch = innerHeight; cam.updateMatrixWorld(); const res = [], seen = new Set();
    const px = p => { const q = p.clone().project(cam); return [(q.x + 1) / 2 * cw, (1 - q.y) / 2 * ch, q.z]; };
    scene.updateMatrixWorld(true);
    scene.traverse(o => {
      if (!(o.isMesh || o.isSprite)) return; let v = o, vis = true; while (v) { if (!v.visible) { vis = false; break; } v = v.parent; } if (!vis) return;
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      for (const m of mats) { const im = m && m.map && m.map.image; if (!im || !im.__txt || !im.__txt.size) continue; if (m.opacity < .2 || m.visible === false) continue;
        let a, b;
        if (o.isSprite) { const sc = new V(); o.getWorldScale(sc); const right = new V().setFromMatrixColumn(cam.matrixWorld, 0), c = new V().setFromMatrixPosition(o.matrixWorld); a = c.clone().addScaledVector(right, -sc.x / 2); b = c.clone().addScaledVector(right, sc.x / 2); }
        else { o.geometry.computeBoundingBox(); const bb = o.geometry.boundingBox, my = (bb.min.y + bb.max.y) / 2, mz = (bb.min.z + bb.max.z) / 2; a = o.localToWorld(new V(bb.min.x, my, mz)); b = o.localToWorld(new V(bb.max.x, my, mz)); if (m.map.repeat && (m.map.repeat.x !== 1)) continue; }
        const pa = px(a), pb = px(b); if (pa[2] > 1 || pb[2] > 1) continue; const c = o.isSprite ? [(pa[0] + pb[0]) / 2, (pa[1] + pb[1]) / 2] : [(pa[0] + pb[0]) / 2, (pa[1] + pb[1]) / 2]; if (c[0] < -20 || c[0] > cw + 20 || c[1] < -20 || c[1] > ch + 20) continue;
        const ratio = Math.hypot(pa[0] - pb[0], pa[1] - pb[1]) / im.width;
        for (const [t, f] of im.__txt) { const sz = f * ratio; if (sz < FLOOR && t.trim().length) { const id = t + '|' + Math.round(c[0]) + ',' + Math.round(c[1]); if (!seen.has(id)) { seen.add(id); res.push({ t: t.slice(0, 40), sz: +sz.toFixed(1), at: [Math.round(c[0]), Math.round(c[1])] }); } } } }
    });
    return res;
  }, FLOOR);
  all[name] = r; console.log(`${name}: ${r.length} small`); for (const e of r) console.log(`   ${e.sz}px  "${e.t}"  @${e.at}`);
}
const shot = async name => { if (only.length && !only.includes(name)) return; await page.screenshot({ path: path.join(out, name + '.png') }); await audit(name); };
await page.waitForTimeout(500); await shot('4-midgame');
await extra(page, shot, async () => {});
// hall pages
await page.evaluate(() => { const g = window.__game; g.visit && g.visit(null); }); await page.waitForTimeout(1500);
await page.evaluate(() => window.__game.openHall()); await page.waitForTimeout(3000);
for (let p = 0; p < 5; p++) { await page.evaluate(p => window.__game.setPage(p), p); await page.waitForTimeout(3000); await shot('hall-p' + p); }
await browser.close(); server.close();
fs.writeFileSync(path.join(out, 'audit.json'), JSON.stringify(all, null, 1));
console.log(errors.length ? 'ERRORS:\n' + errors.slice(0, 5).join('\n') : 'no console errors');
