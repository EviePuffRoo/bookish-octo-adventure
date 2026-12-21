// Dev tool: where do the draw calls go? Usage: node games/expedition/tools/draws.mjs [view]   view = settlement | visit | region | board | under | hall
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
import path from 'node:path';
import { start } from '../../../studio/serve.mjs';
import { key, save } from '../playtest/midgame.mjs';
const view = process.argv[2] || 'settlement';
const server = await start(path.resolve(import.meta.dirname, '..'));
const b = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await b.newPage({ viewport: { width: 412, height: 915 }, hasTouch: true, isMobile: true });
page.on('pageerror', e => console.log('ERR', e.message)); page.on('console', m => { if (m.type() === 'error' || m.type() === 'warning') console.log('CON', m.text().slice(0, 300)); });
const s = JSON.parse(Buffer.from(save(), 'base64').toString()); delete s.startView;
await page.addInitScript(([k, v]) => localStorage.setItem(k, v), [key, Buffer.from(JSON.stringify(s)).toString('base64')]);
await page.goto(`http://localhost:${server.address().port}/`); await page.waitForTimeout(15000);
const T = ms => page.waitForTimeout(ms);
if (view === 'visit') { await page.evaluate(() => window.__game.visit('river')); await T(3000); }
if (view === 'region') { await page.evaluate(() => window.__game.startFold()); await T(14000); }
if (view === 'under') { await page.evaluate(() => window.__game.openDrawer()); await T(3500); }
if (view === 'hall') { await page.evaluate(() => window.__game.startFold()); await T(5000); await page.evaluate(() => window.__game.openHall()); await T(4000); }
await page.screenshot({ path: path.resolve(import.meta.dirname, '../.shots/view-' + view + '.png') });
const r = await page.evaluate(async () => {
  const THREE = await import('three'), fr = new THREE.Frustum(), cm = window.__game.world.camera; cm.updateMatrixWorld(); fr.setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(cm.projectionMatrix, cm.matrixWorldInverse)); const inView = o => { if (o.isInstancedMesh || o.isSkinnedMesh || o.frustumCulled === false) return true; if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere(); const sp = o.geometry.boundingSphere.clone().applyMatrix4(o.matrixWorld); return fr.intersectsSphere(sp); };
  const g = window.__game, sc = g.world.scene, cam = g.world.camera; cam.updateMatrixWorld();
  const out = {}; let n = 0, shadow = 0, tris = 0;
  const kinds = {};
  sc.traverse(o => { if (!o.isMesh && !o.isPoints && !o.isLine) return; if (!(o.layers.mask & 1) || !inView(o)) return; let p = o, vis = true; while (p) { if (!p.visible) { vis = false; break; } p = p.parent; } if (!vis) return;
    const m = Array.isArray(o.material) ? o.material[0] : o.material; if (m && m.visible === false) return;
    const par = (o.parent && o.parent.parent && o.parent.parent.parent === sc ? 'D3' : o.parent && o.parent.parent === sc ? 'D2' : o.parent === sc ? 'D1' : 'Dn'); const k = par + ' ' + (o.isSkinnedMesh ? 'skinned' : o.isInstancedMesh ? 'inst' : 'mesh') + ' ' + (m && m.map ? (m.map.isCanvasTexture ? 'canvas' : 'tex') : 'flat') + (m && m.transparent ? ' transp' : '') + (o.castShadow ? ' +shadow' : '');
    const t = o.geometry.index ? o.geometry.index.count / 3 : o.geometry.attributes.position.count / 3; const e = kinds[k] || (kinds[k] = { n: 0, tris: 0 }); e.n++; e.tris += t * (o.isInstancedMesh ? o.count : 1); n++; if (o.castShadow) shadow++; });
  const i = g.world.renderer.info.render;
  return { merged: JSON.stringify(g.mergeStats), calls: i.calls, tris: Math.round(i.triangles / 1000) + 'k', visibleMeshes: n, casters: shadow, kinds };
});
console.log(view, JSON.stringify(r, null, 1));
await b.close(); server.close();
